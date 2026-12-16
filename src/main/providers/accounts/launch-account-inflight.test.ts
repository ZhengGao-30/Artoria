import { expect, it } from 'vitest'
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
