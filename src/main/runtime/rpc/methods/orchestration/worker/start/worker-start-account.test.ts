import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { refuse } from '../../../../../../../shared/agent-session/failures/agent-session-wire-refusals'
import { agentSessionAccountHomePath } from '../../../../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import type { AgentSessionRecord } from '../../../../../../../shared/agent-session/lifecycle/agent-session-record'
import { agentSessionRecordFixture } from '../../../../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { WorkerStartParams } from '../../../../../../../shared/rpc-contract/orchestration/orchestration-worker-start-params'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../../../../shared/workspace/identity/floating-workspace-id'
import type { AgentSessionAttachParams } from '../../../../../../native-chat/agent-session-wire/acquisition/structured-agent-session-attach'
import type { StructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { createStructuredAgentSessionLogger } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-logger'
import { setStructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { claudeAndCodexAgents } from '../../../../../../native-chat/agent-session-wire/providers/testing/structured-agent-session-adapter-router.test-fixture'
import {
  closeTestStores,
  createStore,
  testState
} from '../../../../../../persistence/persistence-test-harness'
import { LAUNCH_ACCOUNT_CLAUDE_DIR_ENV } from '../../../../../../providers/accounts/launch-account-env'
import { getLaunchAccountInFlight } from '../../../../../../providers/accounts/launch-account-inflight'
import {
  claudeUsageReading,
  cleanUpLaunchAccounts,
  savedClaudeAccounts
} from '../../../../../../providers/accounts/launch-account.test-fixture'
import '../../../../../orchestration/db/contract-constants'
import '../../../../../orchestration/db/messages/mailbox-routing-page'
import '../../../../../orchestration/db/dispatch-row-writer'
import '../../../../../orchestration/db/attempt-outcome-projection'
import { OrcaRuntimeService } from '../../../../../orca-runtime'
import { createWorkerReleaseFixture } from '../release/worker-release.test-fixture'
import { placeWorkerAgent } from './placement/worker-start-agent-placement'

const inFlight = getLaunchAccountInFlight()
const counts = () => Object.fromEntries(inFlight.counts('claude'))
let running: string[] = []
const chats: string[] = []

beforeEach(() => {
  testState.dir = mkdtempSync(join(tmpdir(), 'orca-worker-account-'))
})

afterEach(async () => {
  running.splice(0).forEach((key) => inFlight.release(key))
  await inFlight.prune({ isTerminalRunningAgent: async () => false, terminalExists: () => false })
  chats.splice(0).forEach((sessionId) => inFlight.unmarkDispatchedSession(sessionId))
  setStructuredAgentSessionHost(null)
  cleanUpLaunchAccounts()
  vi.restoreAllMocks()
  await closeTestStores()
  rmSync(testState.dir, { recursive: true, force: true })
})

/** One running worker is on `other`, two ordinary launches on the selected account. */
function workerHost() {
  const accounts = savedClaudeAccounts(
    { selected: claudeUsageReading('selected', 10), other: claudeUsageReading('other', 10) },
    'selected'
  )
  const store = createStore()
  store.updateSettings({
    accountAutoDispatch: true,
    claudeManagedAccounts: accounts.settings.claudeManagedAccounts,
    activeClaudeManagedAccountId: 'selected',
    activeClaudeManagedAccountIdsByRuntime: { host: 'selected', wsl: {} }
  })
  const fixture = createWorkerReleaseFixture()
  vi.spyOn(fixture.runtime, 'requireStore').mockReturnValue(store)
  vi.spyOn(fixture.runtime, 'getUsageRateLimits').mockReturnValue(
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: dispatch reads only the cached usage of this service.
    accounts.host.getUsageRateLimits() as never
  )
  vi.spyOn(fixture.runtime, 'showTerminalWorkspaceLaunchScope').mockResolvedValue({
    id: 'repo::worktree',
    path: testState.dir,
    connectionId: null,
    repo: null,
    folderWorkspace: null
  })
  running = [
    inFlight.begin('claude', 'other', Date.now(), true),
    inFlight.begin('claude', 'selected'),
    inFlight.begin('claude', 'selected')
  ]
  const start = () => {
    const task = fixture.db.createTask({ spec: 'work', runId: fixture.activeRunId })
    return fixture.call('orchestration.workerStart', {
      task: task.id,
      from: 'term_coord',
      agent: 'claude'
    })
  }
  return { ...fixture, ...accounts, store, start }
}

/** The same start as a chat worker, up to the host's answer to its create. */
function placeChatWorker(created: Awaited<ReturnType<StructuredAgentSessionHost['create']>>) {
  const { db, activeRunId, store, host, router } = workerHost()
  const runtime = new OrcaRuntimeService(store)
  runtime.setOrchestrationDb(db)
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a chat create reads only the usage and the selected Claude folder of these services.
  runtime.setAccountServices({
    rateLimits: host.getUsageRateLimits(),
    claudeAccounts: { getRuntimeConfigDir: () => null }
  } as never)
  vi.spyOn(runtime, 'getStructuredAgentSessionCreateSupport').mockResolvedValue({ supported: true })
  vi.spyOn(runtime, 'ensureStructuredAgentSessionHost').mockResolvedValue()
  const homes: (string | null)[] = []
  const saved = new Map<string, AgentSessionRecord>()
  const getRecord = (sessionId: string) => saved.get(sessionId) ?? null
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stub has every host member a worker's create reads.
  setStructuredAgentSessionHost({
    create: async (_caller: unknown, params: AgentSessionAttachParams) => {
      const { sessionId } = params.envelope
      homes.push(agentSessionAccountHomePath(params.accountHome))
      chats.push(sessionId)
      if (created.ok) {
        saved.set(sessionId, {
          ...agentSessionRecordFixture(),
          sessionId,
          provider: 'claude',
          location: params.location,
          accountHome: params.accountHome
        })
      }
      return created
    },
    deps: {
      agents: claudeAndCodexAgents(),
      logger: createStructuredAgentSessionLogger(),
      store: { getRecord, requireWritableRecord: getRecord, getOperationRow: () => null }
    }
  } as unknown as StructuredAgentSessionHost)
  const task = db.createTask({ spec: 'work', runId: activeRunId })
  const { dispatch } = db.createStartingWorkerDispatch({
    creator: { kind: 'system' },
    maxDepth: 2,
    taskId: task.id,
    startOptions: { agent: 'claude' }
  })
  const placement = placeWorkerAgent({
    runtime,
    db,
    dispatchId: dispatch.id,
    taskId: task.id,
    params: WorkerStartParams.parse({ from: 'term_coord', task: task.id, agent: 'claude' }),
    requestedWorktree: `id:${FLOATING_TERMINAL_WORKTREE_ID}`,
    creationTarget: undefined,
    orchestrationRunId: activeRunId,
    resolvedWorktree: { id: FLOATING_TERMINAL_WORKTREE_ID, repoId: '' },
    mode: { mode: 'structured', preferred: 'structured', reason: 'user_default', detail: '' },
    parentPermission: undefined,
    agent: 'claude',
    launch: {
      preferences: undefined,
      receipt: {
        requested: { agent: 'claude', model: null, effort: null },
        effective: { agent: 'claude', model: null, effort: null }
      }
    },
    effects: [],
    onStage: () => {}
  })
  return { placement, homes, router }
}

it('starts a worker on the account with the fewest workers and names it in the receipt', async () => {
  const { start, router, runtime } = workerHost()
  expect(await start()).toMatchObject({
    state: 'ready',
    launch: { account: { accountId: 'selected', reason: 'headroom' } }
  })
  expect(runtime.createTerminal).toHaveBeenCalledWith(
    'id:repo::worktree',
    expect.objectContaining({
      accountEnv: expect.objectContaining({
        [LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]: router.accountHome('selected')
      })
    })
  )
})

it.each([
  {
    started: 'the account it was dispatched to',
    dispatch: true,
    selected: 'selected',
    saved: 'selected'
  },
  { started: 'the selected account', dispatch: false, selected: 'other', saved: 'other' },
  { started: 'the System default login', dispatch: false, selected: null, saved: null }
])('saves $started with the terminal of a new worker', async ({ dispatch, selected, saved }) => {
  const { start, store, settings, db } = workerHost()
  const selection = {
    activeClaudeManagedAccountId: selected,
    activeClaudeManagedAccountIdsByRuntime: { host: selected, wsl: {} }
  }
  store.updateSettings({ accountAutoDispatch: dispatch, ...selection })
  Object.assign(settings, selection)
  const receipt = await start()
  const { dispatchId } = JSON.parse(JSON.stringify(receipt))
  const row = db.getWorkerTerminalResourceByOwner(dispatchId)
  expect(JSON.parse(row?.resume_session ?? '{}')).toEqual({ launchAccountId: saved })
})

it('counts nothing for a worker whose terminal could not be made', async () => {
  const { start, runtime } = workerHost()
  const before = counts()
  vi.mocked(runtime.createTerminal).mockRejectedValue(new Error('no terminal'))
  expect(await start()).toMatchObject({ state: 'failed' })
  expect(counts()).toEqual(before)
})

it('starts a chat worker the same way and names its account in the receipt', async () => {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a worker's create reads only the fence of the answer.
  const { placement, homes, router } = placeChatWorker({ ok: true, value: { fence: 1 } } as never)
  expect((await placement).launch.account).toEqual({ accountId: 'selected', reason: 'headroom' })
  expect(homes).toEqual([router.accountHome('selected')])
  expect(counts()).toEqual({ other: 1, selected: 3 })
})

it('counts nothing for a chat worker whose create was refused', async () => {
  const { placement } = placeChatWorker({
    ok: false,
    refusal: refuse(
      'structured_agent_session_unsupported',
      { reason: 'hostUnsupported' },
      'Test stops at chat creation.'
    )
  })
  await expect(placement).rejects.toThrow('Test stops at chat creation.')
  expect(counts()).toEqual({ other: 1, selected: 2 })
})
