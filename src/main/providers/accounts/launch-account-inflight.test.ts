import { describe, expect, it } from 'vitest'
import { LaunchAccountInFlight } from './launch-account-inflight'

const launch = { provider: 'claude', accountId: 'a' } as const

it('keeps counting a booting agent until it was seen running and then stopped', async () => {
  const inFlight = new LaunchAccountInFlight()
  const key = inFlight.begin('claude', 'a', 0)
  inFlight.attachHandle(key, 'term-1', launch, 1_000)
  let running = false
  const terminals = { isTerminalRunningAgent: async () => running, terminalExists: () => true }

  await inFlight.prune(terminals, 2_000)
  expect(inFlight.counts('claude').get('a')).toBe(1)

  running = true
  await inFlight.prune(terminals, 3_000)
  running = false
  await inFlight.prune(terminals, 4_000)
  expect(inFlight.counts('claude').get('a')).toBeUndefined()
})

it('stops counting a booting launch once its terminal is gone, not while it cannot tell', async () => {
  const inFlight = new LaunchAccountInFlight()
  for (const handle of ['closed', 'unreadable']) {
    inFlight.attachHandle(inFlight.begin('claude', 'a', 0), handle, launch, 1_000)
  }
  await inFlight.prune(
    {
      isTerminalRunningAgent: async () => false,
      terminalExists: (handle) => {
        if (handle === 'unreadable') {
          throw new Error('runtime_unavailable')
        }
        return false
      }
    },
    2_000
  )
  expect(inFlight.counts('claude').get('a')).toBe(1)
})

it('counts a launch whose pending entry expired during a slow workspace setup', () => {
  const inFlight = new LaunchAccountInFlight()
  inFlight.attachHandle('launch-expired', 'term-2', launch, 10 * 60_000)
  expect(inFlight.counts('claude').get('a')).toBe(1)
})

it('keeps counting a new chat until its first turn ran and ended', () => {
  const inFlight = new LaunchAccountInFlight()
  const startedAt = Date.now()
  inFlight.attachHandle(inFlight.begin('claude', 'a', startedAt), 'chat:s1', launch, startedAt)
  const count = (): number | undefined => inFlight.counts('claude').get('a')

  // Before the first turn a chat publishes no status, then idle: neither ends a turn.
  inFlight.noteChatStatus('s1', null)
  inFlight.noteChatStatus('s1', 'idle')
  inFlight.releaseChatTurn('s1', startedAt + 1_000)
  expect(count()).toBe(1)

  inFlight.markChatWorking('s1')
  inFlight.noteChatStatus('s1', 'attention')
  expect(count()).toBe(1)
  inFlight.releaseChatTurn('s1', startedAt + 2_000)
  expect(count()).toBeUndefined()
})

it('stops counting a chat that stayed idle past the startup grace', () => {
  const inFlight = new LaunchAccountInFlight()
  inFlight.attachHandle(inFlight.begin('claude', 'a', 0), 'chat:s1', launch, 0)
  inFlight.releaseChatTurn('s1', 59_000)
  expect(inFlight.counts('claude').get('a')).toBe(1)
  inFlight.releaseChatTurn('s1', 61_000)
  expect(inFlight.counts('claude').get('a')).toBeUndefined()
})

describe('a dispatched chat across long and repeated turns', () => {
  const MINUTE = 60_000
  const noTerminals = { isTerminalRunningAgent: async () => false, terminalExists: () => false }

  function dispatchedChat() {
    const inFlight = new LaunchAccountInFlight()
    inFlight.markDispatchedSession('s1')
    inFlight.attachHandle(inFlight.begin('claude', 'a', 0), 'chat:s1', launch, 0)
    return { inFlight, count: () => inFlight.counts('claude').get('a') }
  }

  it('counts a turn that runs past 30 minutes until it goes idle', async () => {
    const { inFlight, count } = dispatchedChat()
    inFlight.markChatWorking('s1', 1_000)
    await inFlight.prune(noTerminals, 31 * MINUTE)
    await inFlight.prune(noTerminals, 5 * 60 * MINUTE)
    expect(count()).toBe(1)
    inFlight.noteChatStatus('s1', 'idle')
    expect(count()).toBeUndefined()
  })

  it('stops counting a turn whose end was never reported', async () => {
    const { inFlight, count } = dispatchedChat()
    inFlight.markChatWorking('s1', 1_000)
    await inFlight.prune(noTerminals, 12 * 60 * MINUTE + 1)
    expect(count()).toBeUndefined()
  })

  it('stops counting a chat that never reported running', async () => {
    const { inFlight, count } = dispatchedChat()
    await inFlight.prune(noTerminals, 29 * MINUTE)
    expect(count()).toBe(1)
    await inFlight.prune(noTerminals, 31 * MINUTE)
    expect(count()).toBeUndefined()
  })

  it('counts a second turn once and releases it at idle', () => {
    const { inFlight, count } = dispatchedChat()
    let changes = 0
    inFlight.onChange(() => changes++)
    inFlight.noteChatStatus('s1', 'working')
    inFlight.noteChatStatus('s1', 'idle')
    expect(count()).toBeUndefined()

    inFlight.noteChatStatus('s1', 'working')
    inFlight.noteChatStatus('s1', 'attention')
    inFlight.noteChatStatus('s1', 'working')
    expect(count()).toBe(1)
    inFlight.noteChatStatus('s1', 'idle')
    expect(count()).toBeUndefined()
    expect(changes).toBe(3)
  })

  it('forgets a closed chat, whatever it reports afterwards', () => {
    const { inFlight, count } = dispatchedChat()
    inFlight.noteChatStatus('s1', 'working')
    inFlight.unmarkDispatchedSession('s1')
    expect(count()).toBeUndefined()
    inFlight.noteChatStatus('s1', 'working')
    expect(count()).toBeUndefined()
    expect(inFlight.isDispatchedSession('s1')).toBe(false)
  })

  it('ignores turns of chats that dispatch never placed', () => {
    const { inFlight, count } = dispatchedChat()
    inFlight.noteChatStatus('another-chat', 'working')
    expect(count()).toBe(1)
  })
})
