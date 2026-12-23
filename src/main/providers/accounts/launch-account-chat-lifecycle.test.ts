import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { setStructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import type { StructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-host'
import {
  noteChatConversationClosed,
  noteChatLaunchAccountStatus
} from './launch-account-chat-lifecycle'
import { getLaunchAccountInFlight } from './launch-account-inflight'
import { chatKeepsLaunchAccount, installSavedWorkerLookup } from './launch-account-retention'
import { cleanUpLaunchAccounts, savedWorkerChat } from './launch-account.test-fixture'

const WORKER = '9412200c-0000-4000-8000-000000000001'
const CLEARED_INTO = '9412200c-0000-4000-8000-000000000002'
const ORDINARY = '9412200c-0000-4000-8000-000000000003'
const NAMED = '9412200c-0000-4000-8000-000000000004'

const report = (
  sessionId: string,
  status: 'working' | 'attention' | 'idle',
  accountId?: string
): void =>
  noteChatLaunchAccountStatus({
    sessionId,
    status,
    agent: 'claude',
    ...(accountId ? { accountId } : {})
  })

const counted = () => ({
  workers: Object.fromEntries(getLaunchAccountInFlight().workerCounts('claude')),
  all: Object.fromEntries(getLaunchAccountInFlight().counts('claude'))
})

/** A chat dispatch put on `accountId`, as its create leaves it before the first turn. */
function placedChat(sessionId: string, accountId: string, worker: boolean): void {
  const inFlight = getLaunchAccountInFlight()
  inFlight.markDispatchedSession(sessionId)
  inFlight.attachHandle(
    inFlight.begin('claude', accountId, Date.now(), worker),
    `chat:${sessionId}`,
    { provider: 'claude', accountId, worker, reason: 'headroom' }
  )
}

afterEach(() => {
  for (const sessionId of [WORKER, CLEARED_INTO, ORDINARY, NAMED]) {
    noteChatConversationClosed({ sessionId, chatEnded: true })
  }
  setStructuredAgentSessionHost(null)
  cleanUpLaunchAccounts()
})

describe('counting a working chat on the account it runs on', () => {
  it('moves a worker count to the account its agent reports', () => {
    placedChat(WORKER, 'a', true)
    report(WORKER, 'working', 'b')
    expect(counted()).toEqual({ workers: { b: 1 }, all: { b: 1 } })
    report(WORKER, 'idle', 'b')
    expect(counted()).toEqual({ workers: {}, all: {} })
  })

  it('counts a worker this process never placed, as after a restart', () => {
    savedWorkerChat(WORKER)
    report(WORKER, 'working', 'b')
    report(WORKER, 'attention', 'b')
    expect(counted()).toEqual({ workers: { b: 1 }, all: { b: 1 } })
  })

  it('counts the chat a worker continued into with /clear', () => {
    savedWorkerChat(WORKER)
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the lineage read asks the store only for the chat a session was cleared from.
    setStructuredAgentSessionHost({
      deps: {
        store: { latestClearedFrom: (id: string) => (id === CLEARED_INTO ? WORKER : null) }
      }
    } as unknown as StructuredAgentSessionHost)
    report(CLEARED_INTO, 'working', 'b')
    expect(counted().workers).toEqual({ b: 1 })
  })

  it('leaves the person own chats out, reading the saved workers once for each', () => {
    const { lookups } = savedWorkerChat(WORKER)
    for (let turn = 0; turn < 3; turn++) {
      report(ORDINARY, 'working', 'a')
      report(ORDINARY, 'idle', 'a')
    }
    // On the system login there is no saved account to count, so nothing is looked up either.
    report(NAMED, 'working')
    expect(counted()).toEqual({ workers: {}, all: {} })
    expect(lookups.opened).toBe(1)
  })
})

describe('ending a chat', () => {
  it('releases its count and forgets it when it closes during a turn', () => {
    placedChat(NAMED, 'a', false)
    report(NAMED, 'working', 'a')
    noteChatConversationClosed({ sessionId: NAMED, chatEnded: true })

    expect(counted().all).toEqual({})
    expect(getLaunchAccountInFlight().isDispatchedSession(NAMED)).toBe(false)
    expect(getLaunchAccountInFlight().chatPlacement(NAMED)).toBeUndefined()
    report(NAMED, 'working', 'a')
    expect(counted().all).toEqual({})
  })

  it('releases only the count when its conversation merely leaves memory', () => {
    placedChat(NAMED, 'a', false)
    report(NAMED, 'working', 'a')
    noteChatConversationClosed({ sessionId: NAMED, chatEnded: false })

    expect(counted().all).toEqual({})
    expect(getLaunchAccountInFlight().isDispatchedSession(NAMED)).toBe(true)
    report(NAMED, 'working', 'a')
    expect(counted().all).toEqual({ a: 1 })
  })
})

describe('keeping a chat on its account after an app restart', () => {
  const record = (
    sessionId: string,
    provider: 'claude' | 'codex',
    home: string
  ): Parameters<typeof chatKeepsLaunchAccount>[0] => ({
    sessionId,
    provider,
    accountHome: {
      variable: provider === 'claude' ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME',
      path: home
    },
    location: {
      executionHostId: 'local',
      wslDistro: null,
      workspaceId: 'workspace-1',
      workspaceKind: 'git-worktree'
    }
  })
  const CLAUDE_HOME = join('/data', 'claude-profiles', 'account2', 'home')
  const CODEX_HOME = join('/data', 'codex-accounts', 'account2', 'home')

  it.each([
    { provider: 'claude' as const, home: CLAUDE_HOME },
    { provider: 'codex' as const, home: CODEX_HOME }
  ])('knows a $provider worker from its saved row alone', ({ provider, home }) => {
    savedWorkerChat(WORKER)
    expect(chatKeepsLaunchAccount(record(WORKER, provider, home))).toBe(true)
  })

  it.each([
    { login: 'the System default login', home: join('/home', '.claude') },
    { login: 'a saved account', home: CLAUDE_HOME }
  ])('costs an ordinary chat on $login one read of the saved workers', ({ home }) => {
    const { lookups } = savedWorkerChat(WORKER)
    for (let turn = 0; turn < 3; turn++) {
      expect(chatKeepsLaunchAccount(record(ORDINARY, 'claude', home))).toBe(false)
    }
    expect(lookups.opened).toBe(1)
  })

  it('remembers no chat as ordinary while there are no saved workers yet', () => {
    const { db } = savedWorkerChat(WORKER)
    let saved: typeof db | null = null
    installSavedWorkerLookup(() => saved)
    expect(chatKeepsLaunchAccount(record(WORKER, 'claude', CLAUDE_HOME))).toBe(false)
    saved = db
    expect(chatKeepsLaunchAccount(record(WORKER, 'claude', CLAUDE_HOME))).toBe(true)
  })
})
