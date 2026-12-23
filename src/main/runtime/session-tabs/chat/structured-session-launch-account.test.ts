import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CodexManagedAccount } from '../../../../shared/agent-accounts/managed-account-types'
import {
  agentSessionAccountHome,
  agentSessionAccountHomePath
} from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import {
  isPersistedAgentSessionRecord,
  type AgentSessionRecord
} from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { agentSessionRecordFixture } from '../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { indexAccountUsageObservations } from '../../../../shared/agent-usage/rate-limits/account-usage-observations'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../shared/workspace/identity/floating-workspace-id'
import {
  claudeLaunchKeepsRecordAccount,
  prepareClaudeLaunchAccount
} from '../../../claude/structured/launch/claude-launch-account'
import { CODEX_STRUCTURED_AGENT } from '../../../codex/structured/launch/codex-structured-agent-definition'
import { reserveRequestFor } from '../../../native-chat/agent-session-wire/acquisition/structured-agent-session-attach'
import type { StructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { setStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { getManagedDataAccountService } from '../../../managed-data-accounts/service'
import {
  closeTestStores,
  createStore,
  testState
} from '../../../persistence/persistence-test-harness'
import {
  noteChatConversationClosed,
  noteChatLaunchAccountStatus
} from '../../../providers/accounts/launch-account-chat-lifecycle'
import { getLaunchAccountInFlight } from '../../../providers/accounts/launch-account-inflight'
import {
  claudeUsageReading,
  cleanUpLaunchAccounts,
  savedClaudeAccounts,
  savedWorkerChat
} from '../../../providers/accounts/launch-account.test-fixture'
import { foundAgentSessionRecord } from '../../agent-session/records/agent-session-record-founding'
import { commitAgentSessionProviderSwitch } from '../../agent-session/records/agent-session-record-provider-switch'
import { OrcaRuntimeService } from '../../orca-runtime'
import {
  mintStructuredWorkerHandle,
  mintStructuredWorkerPaneKey,
  structuredWorkerIdentities
} from '../../orchestration/terminal-authority/structured-sessions/structured-worker-identity'
import { structuredWorkerProcessIncarnation } from '../../orchestration/terminal-authority/structured-sessions/structured-worker-incarnation'
import { releasingUncreatedChatAccount } from './structured-session-launch-account'

const CHAT = '9412200c-0000-4000-8000-000000000001'
const ORDINARY_CHAT = '9412200c-0000-4000-8000-000000000002'

beforeEach(() => {
  testState.dir = mkdtempSync(join(tmpdir(), 'orca-chat-account-'))
})

afterEach(async () => {
  getLaunchAccountInFlight().unmarkDispatchedSession(CHAT)
  structuredWorkerIdentities.clear()
  setStructuredAgentSessionHost(null)
  cleanUpLaunchAccounts()
  vi.restoreAllMocks()
  await closeTestStores()
  rmSync(testState.dir, { recursive: true, force: true })
})

/** A host whose selected account is `selected`; `roomy` has far more quota left. */
function chatHost() {
  const accounts = savedClaudeAccounts(
    { selected: claudeUsageReading('selected', 80), roomy: claudeUsageReading('roomy', 5) },
    'selected'
  )
  const store = createStore()
  store.updateSettings({
    claudeManagedAccounts: accounts.settings.claudeManagedAccounts,
    activeClaudeManagedAccountId: 'selected',
    activeClaudeManagedAccountIdsByRuntime: { host: 'selected', wsl: {} }
  })
  const runtime = new OrcaRuntimeService(store)
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a chat create reads only the usage readings and the selected Claude folder of these services.
  runtime.setAccountServices({
    rateLimits: accounts.host.getUsageRateLimits(),
    claudeAccounts: { getRuntimeConfigDir: () => null }
  } as never)
  vi.spyOn(runtime, 'getStructuredAgentSessionCreateSupport').mockResolvedValue({ supported: true })
  const create = (account?: string, agent: 'claude' | 'gemini' = 'claude') =>
    runtime.resolveStructuredAgentSessionCreateIntent({
      envelope: { sessionId: CHAT, clientOperationId: 'create-1' },
      worktree: FLOATING_TERMINAL_WORKTREE_ID,
      agent,
      ...(account ? { account } : {})
    })
  return { ...accounts, runtime, store, create }
}

function registerWorker(): void {
  structuredWorkerIdentities.register({
    handle: mintStructuredWorkerHandle(),
    sessionId: CHAT,
    agent: 'claude',
    paneKey: mintStructuredWorkerPaneKey(CHAT),
    processIncarnation: structuredWorkerProcessIncarnation(CHAT),
    worktreeId: FLOATING_TERMINAL_WORKTREE_ID,
    hostScope: { kind: 'local', hostId: 'local' }
  })
}

const counts = () => Object.fromEntries(getLaunchAccountInFlight().counts('claude'))

/** The record a created chat is saved as. */
function savedRecord(
  params: Awaited<ReturnType<OrcaRuntimeService['resolveStructuredAgentSessionCreateIntent']>>
): AgentSessionRecord {
  const request = reserveRequestFor({
    sessionId: CHAT,
    params,
    callerKey: 'test',
    fingerprint: 'create-1',
    now: 1,
    authority: {
      spawnToken: 'spawn-1',
      claimKeyId: 'key-1',
      handoffOperationId: null,
      probe: { outcome: 'pid-absent' }
    }
  })
  const record = foundAgentSessionRecord(request, request)
  expect(isPersistedAgentSessionRecord(record)).toBe(true)
  return record
}

/** The folder a Claude chat's next start runs in. */
async function claudeStartHome(
  router: ReturnType<typeof savedClaudeAccounts>['router'],
  record: AgentSessionRecord
): Promise<string> {
  const keeps = claudeLaunchKeepsRecordAccount({
    router,
    record,
    keptHome: null,
    overlay: undefined
  })
  const recordHome = agentSessionAccountHomePath(record.accountHome) ?? ''
  return (await prepareClaudeLaunchAccount(router, {}, recordHome, true, keeps)).home
}

/** How the marks a process keeps in memory are lost. */
const FORGOTTEN = [
  {
    when: 'after an app restart',
    forget: () => getLaunchAccountInFlight().unmarkDispatchedSession(CHAT)
  },
  {
    when: 'after it was closed and opened again',
    forget: () => noteChatConversationClosed({ sessionId: CHAT, chatEnded: true })
  }
]

const reportStatus = (status: 'working' | 'idle', accountId: string): void =>
  noteChatLaunchAccountStatus({ sessionId: CHAT, status, agent: 'claude', accountId })

describe('an ordinary Claude chat started with --account auto', () => {
  it.each(['auto', ' Auto '])(
    'starts on the account chosen for %j and is counted there',
    async (account) => {
      const { create, router, runtime } = chatHost()
      const record = savedRecord(await create(account))
      expect(agentSessionAccountHomePath(record.accountHome)).toBe(router.accountHome('roomy'))
      expect(record).not.toHaveProperty('keepsLaunchAccount')

      reportStatus('idle', 'roomy')
      reportStatus('working', 'roomy')
      // Its first turn runs where it was placed, whatever is selected.
      expect(await runtime.resolveStructuredAgentLaunchAccountHome(record)).toBeNull()
      expect(await claudeStartHome(router, record)).toBe(router.accountHome('roomy'))
      expect(counts()).toEqual({ roomy: 1 })
    }
  )

  it.each([
    {
      when: 'at its next turn',
      forget: () => {
        reportStatus('working', 'roomy')
        reportStatus('idle', 'roomy')
      }
    },
    ...FORGOTTEN
  ])('follows the selected account $when, counted on none', async ({ forget }) => {
    const { create, router, runtime } = chatHost()
    const record = savedRecord(await create(' Auto '))
    forget()

    expect(await claudeStartHome(router, record)).toBe(router.accountHome('selected'))
    expect(
      agentSessionAccountHomePath(await runtime.resolveStructuredAgentLaunchAccountHome(record))
    ).toBe(router.accountHome('selected'))
    reportStatus('working', 'selected')
    expect(counts()).toEqual({})
  })

  it('does not end the stay of a worker started the same way', async () => {
    const { create, router } = chatHost()
    registerWorker()
    const record = savedRecord(await create('auto'))
    reportStatus('working', 'roomy')
    reportStatus('idle', 'roomy')
    expect(getLaunchAccountInFlight().keepsDispatchedAccount(CHAT)).toBe(true)
    expect(await claudeStartHome(router, record)).toBe(router.accountHome('roomy'))
  })
})

describe('the account a new chat is created on', () => {
  it('is the selected one for an ordinary chat, which dispatch neither marks nor counts', async () => {
    const { create, router } = chatHost()
    const created = await create()
    expect(agentSessionAccountHomePath(created.accountHome)).toBe(router.accountHome('selected'))
    expect(counts()).toEqual({})
    expect(getLaunchAccountInFlight().isDispatchedSession(CHAT)).toBe(false)
  })

  it('is the selected one for an ordinary Gemini chat too', async () => {
    const { create } = chatHost()
    const service = getManagedDataAccountService()
    const tokens = { access_token: 'token', refresh_token: 'refresh', expiry_date: 1 }
    await service.addGeminiAccount(tokens, 'first@example.test')
    const { accounts } = await service.addGeminiAccount(tokens, 'second@example.test')
    await service.select('gemini', accounts[0].id)
    const created = await create(undefined, 'gemini')
    expect(agentSessionAccountHomePath(created.accountHome)).toBe(
      join(testState.dir, 'managed-data-accounts', 'gemini', accounts[0].id)
    )
    expect(Object.fromEntries(getLaunchAccountInFlight().counts('gemini'))).toEqual({})
  })

  it('is its own for a worker, which stays there and is counted as a worker', async () => {
    const { create, router } = chatHost()
    registerWorker()
    const created = await create()
    expect(agentSessionAccountHomePath(created.accountHome)).toBe(router.accountHome('roomy'))
    expect(Object.fromEntries(getLaunchAccountInFlight().workerCounts('claude'))).toEqual({
      roomy: 1
    })
    expect(getLaunchAccountInFlight().chatPlacement(CHAT)).toMatchObject({
      accountId: 'roomy',
      reason: 'headroom'
    })
  })

  it('is the named one, also when it is the selected account', async () => {
    const { create, router } = chatHost()
    const created = await create('selected')
    expect(agentSessionAccountHomePath(created.accountHome)).toBe(router.accountHome('selected'))
    expect(counts()).toEqual({ selected: 1 })
    expect(getLaunchAccountInFlight().isDispatchedSession(CHAT)).toBe(true)
  })

  it('stays what it was when the same create is sent again, and is counted once', async () => {
    const { create, router } = chatHost()
    const first = await create('roomy')
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the replay reads only the saved record of the chat.
    setStructuredAgentSessionHost({
      deps: { store: { getRecord: () => ({ accountHome: first.accountHome }) } }
    } as unknown as StructuredAgentSessionHost)
    const again = await create('roomy')
    expect(agentSessionAccountHomePath(again.accountHome)).toBe(router.accountHome('roomy'))
    expect(counts()).toEqual({ roomy: 1 })
  })
})

it('leaves no count or mark for a chat that was never made, and keeps those of one that was', async () => {
  const { create } = chatHost()
  await create('roomy')
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the release reads only whether the chat has a record.
  setStructuredAgentSessionHost({
    deps: { store: { getRecord: () => ({ sessionId: CHAT }) } }
  } as unknown as StructuredAgentSessionHost)
  const refused = async () => ({ ok: false })
  await releasingUncreatedChatAccount(CHAT, refused)
  expect(counts()).toEqual({ roomy: 1 })

  setStructuredAgentSessionHost(null)
  await releasingUncreatedChatAccount(CHAT, refused)
  expect(counts()).toEqual({})
  expect(getLaunchAccountInFlight().isDispatchedSession(CHAT)).toBe(false)
})

it('says why an automatic choice failed and starts the worker on the selected account', async () => {
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { create, runtime, router } = chatHost()
  registerWorker()
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: only the usage reading is asked for before the choice fails.
  runtime.setAccountServices({
    rateLimits: {
      cachedAccountUsage: () => {
        throw new Error('usage unreadable')
      }
    },
    claudeAccounts: { getRuntimeConfigDir: () => null }
  } as never)
  const created = await create()
  expect(agentSessionAccountHomePath(created.accountHome)).toBe(router.accountHome('selected'))
  expect(warned.mock.calls.flat().join(' ')).toContain('usage unreadable')
})

describe('a Claude chat while another account is selected', () => {
  it.each(FORGOTTEN)('keeps the account it was started with $when', async ({ forget }) => {
    const { create, router, runtime } = chatHost()
    const record = savedRecord(await create('roomy'))
    forget()

    // Null keeps the account the chat was created on.
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(record)).toBeNull()
    expect(await claudeStartHome(router, record)).toBe(router.accountHome('roomy'))

    // A record saved before the choice was kept follows the selection, as it always did.
    const { keepsLaunchAccount: _, ...older } = record
    expect(await claudeStartHome(router, older)).toBe(router.accountHome('selected'))
  })

  it('follows the selection of the agent it was switched to', async () => {
    const { create, runtime } = chatHost()
    const record = savedRecord(await create('roomy'))
    const switched = commitAgentSessionProviderSwitch(record, {
      provider: 'codex',
      accountHome: agentSessionAccountHome(CODEX_STRUCTURED_AGENT, join(testState.dir, 'codex')),
      now: 2
    })
    expect(getLaunchAccountInFlight().isDispatchedSession(CHAT)).toBe(true)
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(switched)).not.toBeNull()
  })

  it('follows the selection once the account it was started with was removed', async () => {
    const { create, router, settings } = chatHost()
    const record = savedRecord(await create('roomy'))
    settings.claudeManagedAccounts = settings.claudeManagedAccounts.filter(
      ({ id }) => id !== 'roomy'
    )
    expect(await claudeStartHome(router, record)).toBe(router.accountHome('selected'))
  })

  it('keeps a worker on the System default login, and only a worker', async () => {
    const { router, runtime } = chatHost()
    savedWorkerChat(CHAT)
    const record = {
      ...agentSessionRecordFixture(),
      sessionId: CHAT,
      provider: 'claude',
      accountHome: {
        variable: 'CLAUDE_CONFIG_DIR' as const,
        path: router.systemDefaultHome()
      }
    }
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(record)).toBeNull()
    expect(await claudeStartHome(router, record)).toBe(router.systemDefaultHome())

    const ordinary = { ...record, sessionId: ORDINARY_CHAT }
    expect(await claudeStartHome(router, ordinary)).toBe(router.accountHome('selected'))
  })
})

/** Codex accounts `account1`, which is selected, and `account2` in `managedHomePath`. */
function codexHost(managedHomePath: string) {
  const store = createStore()
  store.updateSettings({
    codexManagedAccounts: ['account1', 'account2'].map((id): CodexManagedAccount => ({
      id,
      email: `${id}@example.test`,
      managedHomePath: id === 'account2' ? managedHomePath : join(testState.dir, id),
      createdAt: 1,
      updatedAt: 1,
      lastAuthenticatedAt: 1
    })),
    activeCodexManagedAccountId: 'account1',
    activeCodexManagedAccountIdsByRuntime: { host: 'account1', wsl: {} },
    // Trust is written to the real home.
    agentWorkspaceTrustEnabled: false
  })
  return new OrcaRuntimeService(store)
}

describe('a Codex chat while another account is selected', () => {
  it.each(FORGOTTEN)('keeps the account it was started with $when', async ({ forget }) => {
    const home = join(testState.dir, 'codex-accounts', 'account2', 'home')
    mkdirSync(home, { recursive: true })
    const runtime = codexHost(home)
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a named account is chosen from the usage readings alone.
    runtime.setAccountServices({
      rateLimits: { cachedAccountUsage: () => indexAccountUsageObservations(null, []) }
    } as never)
    vi.spyOn(runtime, 'getStructuredAgentSessionCreateSupport').mockResolvedValue({
      supported: true
    })
    const record = savedRecord(
      await runtime.resolveStructuredAgentSessionCreateIntent({
        envelope: { sessionId: CHAT, clientOperationId: 'create-1' },
        worktree: FLOATING_TERMINAL_WORKTREE_ID,
        agent: 'codex',
        account: 'account2'
      })
    )
    forget()

    expect(agentSessionAccountHomePath(record.accountHome)).toBe(home)
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(record)).toBeNull()
    const { keepsLaunchAccount: _, ...older } = record
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(older)).not.toBeNull()
  })

  it('keeps a worker on the System default login, and only a worker', async () => {
    const runtime = codexHost(join(testState.dir, 'codex-accounts', 'account2', 'home'))
    savedWorkerChat(CHAT)
    const record = {
      ...agentSessionRecordFixture(),
      sessionId: CHAT,
      provider: 'codex',
      accountHome: agentSessionAccountHome(CODEX_STRUCTURED_AGENT, join(testState.dir, '.codex'))
    }
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(record)).toBeNull()
    expect(
      await runtime.resolveStructuredAgentLaunchAccountHome({ ...record, sessionId: ORDINARY_CHAT })
    ).not.toBeNull()
  })
})

describe('a Codex worker after an app restart', () => {
  const recordedAt = (home: string) => ({
    ...agentSessionRecordFixture(),
    sessionId: CHAT,
    provider: 'codex',
    accountHome: agentSessionAccountHome(CODEX_STRUCTURED_AGENT, home)
  })

  it('launches from its recorded folder, not the selected account', async () => {
    const home = join(testState.dir, 'codex-accounts', 'account2', 'home')
    const runtime = codexHost(home)
    savedWorkerChat(CHAT)
    // Null keeps the account the chat was created on.
    expect(await runtime.resolveStructuredAgentLaunchAccountHome(recordedAt(home))).toBeNull()
    expect(
      await runtime.prepareStructuredAgentLaunchAccountHome(recordedAt(home), testState.dir)
    ).toBeNull()
  })

  it('launches from the folder its account uses now when the recorded path is outdated', async () => {
    const home = join(testState.dir, 'codex-accounts', 'account2', 'home')
    const runtime = codexHost(home)
    savedWorkerChat(CHAT)
    const outdated = join('/older-data', 'codex-accounts', 'account2', 'home')
    const prepared = await runtime.prepareStructuredAgentLaunchAccountHome(
      recordedAt(outdated),
      testState.dir
    )
    expect(agentSessionAccountHomePath(prepared)).toBe(home)
  })
})
