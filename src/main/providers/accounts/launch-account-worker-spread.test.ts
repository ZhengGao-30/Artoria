import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import { LOCAL_USAGE_READINGS_HOST_ID } from '../../../shared/agent-usage/rate-limits/usage-readings-types'
import { UsageReadingsStore } from '../../rate-limits/readings/usage-readings-store'
import { LAUNCH_ACCOUNT_CLAUDE_DIR_ENV } from './launch-account-env'
import { noteChatLaunchAccountStatus } from './launch-account-chat-lifecycle'
import { getLaunchAccountInFlight } from './launch-account-inflight'
import {
  claudeUsageReading,
  cleanUpLaunchAccounts,
  savedClaudeAccounts
} from './launch-account.test-fixture'

const ACCOUNTS = ['a', 'b', 'c', 'd']

function readings(used: readonly number[]) {
  return Object.fromEntries(ACCOUNTS.map((id, index) => [id, claudeUsageReading(id, used[index])]))
}

afterEach(() => {
  getLaunchAccountInFlight().unmarkDispatchedSession('front-desk')
  cleanUpLaunchAccounts()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe.each([
  { headroom: 'even', used: [10, 10, 10, 10] },
  { headroom: 'uneven', used: [5, 30, 60, 85] }
])('four workers started together with $headroom headroom', ({ used }) => {
  it.each(ACCOUNTS)('take four accounts while a front desk pinned to %s is busy', async (desk) => {
    const { dispatch } = savedClaudeAccounts(readings(used), 'a')
    const frontDesk = await dispatch({ requested: desk })
    getLaunchAccountInFlight().markDispatchedSession('front-desk')
    frontDesk?.attach('chat:front-desk')
    noteChatLaunchAccountStatus({
      sessionId: 'front-desk',
      status: 'working',
      agent: 'claude',
      accountId: desk
    })

    const workers = await Promise.all(ACCOUNTS.map(() => dispatch({ worker: true })))

    expect(workers.map((worker) => worker?.accountId).sort()).toEqual(ACCOUNTS)
  })

  it.each(ACCOUNTS)('take four accounts while the front desk follows selected %s', async (desk) => {
    const { dispatch } = savedClaudeAccounts(readings(used), desk)
    noteChatLaunchAccountStatus({
      sessionId: 'front-desk',
      status: 'working',
      agent: 'claude',
      accountId: desk
    })

    const workers = await Promise.all(ACCOUNTS.map(() => dispatch({ worker: true })))

    expect(workers.map((worker) => worker?.accountId).sort()).toEqual(ACCOUNTS)
  })
})

it('puts a worker where the fewest workers are before it weighs other launches', async () => {
  const { dispatch } = savedClaudeAccounts(readings([10, 10, 95, 95]), 'a')
  const first = await dispatch({ worker: true })
  expect(first?.accountId).toBe('a')
  await dispatch({ requested: 'b' })
  await dispatch({ requested: 'b' })

  // An ordinary launch still goes by everything running; c and d are nearly spent for both.
  expect((await dispatch())?.accountId).toBe('a')
  expect((await dispatch({ worker: true }))?.accountId).toBe('b')
})

it('doubles workers up on healthy accounts before a nearly spent one', async () => {
  const { dispatch } = savedClaudeAccounts(readings([20, 40, 30, 95]), 'd')
  const workers = await Promise.all(ACCOUNTS.map(() => dispatch({ worker: true })))
  expect(workers.map((worker) => worker?.accountId).sort()).toEqual(['a', 'a', 'b', 'c'])
})

describe('the account folder a dispatched launch is given', () => {
  const only = {
    selected: claudeUsageReading('selected', 10),
    spent: claudeUsageReading('spent', 100)
  }

  it('is the account own folder for a worker or a named pick of the selected account', async () => {
    const { dispatch, router } = savedClaudeAccounts(only, 'selected')
    for (const request of [{ worker: true }, { requested: 'selected' }, { requested: 'auto' }]) {
      const dispatched = await dispatch(request)
      expect(dispatched?.accountId).toBe('selected')
      expect(dispatched?.env[LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]).toBe(router.accountHome('selected'))
    }
  })

  it('leaves an ordinary launch on the selected account following the selection', async () => {
    const { dispatch } = savedClaudeAccounts(only, 'selected')
    expect(await dispatch()).toMatchObject({ accountId: 'selected', env: {} })
  })

  it('is judged by the selection after the usage refresh, not before it', async () => {
    const old = Date.now() - 11 * 60_000
    const accounts = savedClaudeAccounts(
      { a: claudeUsageReading('a', 10, old), b: claudeUsageReading('b', 20, old) },
      'a',
      { fetchInactiveClaudeAccountsOnOpen: async () => accounts.select('b') }
    )
    const dispatched = await accounts.dispatch()
    expect(dispatched?.accountId).toBe('a')
    expect(dispatched?.env[LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]).toBe(accounts.router.accountHome('a'))
  })
})

describe('parallel starts that need newer usage', () => {
  const STALE = Date.now() - 11 * 60_000

  it('wait for the one running refresh instead of choosing on the old readings', async () => {
    const usage = {
      a: claudeUsageReading('a', 40, STALE),
      b: claudeUsageReading('b', 0, STALE),
      c: claudeUsageReading('c', 30, STALE)
    }
    let finish = (): void => {}
    const read = new Promise<void>((resolve) => (finish = resolve))
    let reads = 0
    const { dispatch } = savedClaudeAccounts(usage, 'a', {
      // As the service does, a second call returns at once while the first is still reading.
      fetchInactiveClaudeAccountsOnOpen: async () => {
        reads += 1
        if (reads === 1) {
          await read
          usage.b = claudeUsageReading('b', 100)
        }
      }
    })

    const starts = Promise.all([dispatch({ worker: true }), dispatch({ worker: true })])
    await vi.waitFor(() => expect(reads).toBe(1))
    finish()

    expect((await starts).map((worker) => worker?.accountId)).toEqual(['c', 'a'])
    expect(reads).toBe(1)
  })

  it('stop waiting for a refresh that never ends', async () => {
    vi.useFakeTimers({ now: STALE + 11 * 60_000 })
    const { dispatch } = savedClaudeAccounts(
      { a: claudeUsageReading('a', 40, STALE), b: claudeUsageReading('b', 0, STALE) },
      'a',
      { fetchInactiveClaudeAccountsOnOpen: () => new Promise(() => {}) }
    )
    const started = dispatch({ worker: true })
    await vi.advanceTimersByTimeAsync(2_500)
    expect((await started)?.accountId).toBe('b')
  })
})

describe('an account that was used up when its usage reads began to fail', () => {
  const RESETS_AFTER_MS = 86_400_000
  const failed = (reading: ProviderRateLimits): ProviderRateLimits => ({
    ...reading,
    status: 'error',
    error: 'Too many requests'
  })
  /** Two workers started one after the other: each takes an account of its own when both are free. */
  const nextTwo = async (dispatch: ReturnType<typeof savedClaudeAccounts>['dispatch']) =>
    [
      (await dispatch({ worker: true }))?.accountId,
      (await dispatch({ worker: true }))?.accountId
    ].toSorted()

  it('is passed over until its reset, by the windows the failed read kept', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { dispatch } = savedClaudeAccounts(
      { a: claudeUsageReading('a', 60), b: failed(claudeUsageReading('b', 100)) },
      'a'
    )

    expect((await dispatch({ worker: true }))?.accountId).toBe('a')
    expect((await dispatch({ worker: true }))?.accountId).toBe('a')
    expect(await dispatch({ requested: 'b' })).toMatchObject({
      accountId: 'b',
      warning: 'Account b is limited; launching anyway.'
    })

    vi.setSystemTime(Date.now() + RESETS_AFTER_MS)
    expect(await nextTwo(dispatch)).toEqual(['a', 'b'])
  })

  /** The accounts after a restart: b's `past` reading is saved, and its reads now fail with `kept`. */
  async function restartedHost(
    past: ProviderRateLimits,
    kept: Partial<ProviderRateLimits>,
    later?: ProviderRateLimits
  ) {
    const dir = mkdtempSync(join(tmpdir(), 'orca-spent-account-'))
    const file = join(dir, 'readings.json')
    const before = new UsageReadingsStore(file)
    for (const reading of later ? [past, later] : [past]) {
      before.recordProviderLimits(LOCAL_USAGE_READINGS_HOST_ID, reading)
    }
    await before.flush()
    before.stop()
    const reopened = new UsageReadingsStore(file)
    onTestFinished(() => {
      reopened.stop()
      rmSync(dir, { recursive: true, force: true })
    })
    return savedClaudeAccounts(
      { a: claudeUsageReading('a', 60), b: failed({ ...past, ...kept }) },
      'a',
      { getUsageReadings: (hostId) => reopened.getSnapshot(hostId) }
    )
  }
  const LOST = { session: null, weekly: null, monthly: null }

  it('is passed over until its reset once a restart or a day of failures lost those windows', async () => {
    const { dispatch } = await restartedHost(claudeUsageReading('b', 100), LOST)
    vi.useFakeTimers({ toFake: ['Date'] })

    expect((await dispatch({ worker: true }))?.accountId).toBe('a')
    expect((await dispatch({ worker: true }))?.accountId).toBe('a')

    vi.setSystemTime(Date.now() + RESETS_AFTER_MS)
    expect(await nextTwo(dispatch)).toEqual(['a', 'b'])
  })

  it('is chosen again once another login signed in to it', async () => {
    const { dispatch, settings } = await restartedHost(claudeUsageReading('b', 100), LOST)
    settings.claudeManagedAccounts[1].updatedAt = Date.now() + 1_000

    expect(await nextTwo(dispatch)).toEqual(['a', 'b'])
  })

  it('is judged by the windows the failed read kept, not by one its plan no longer has', async () => {
    const spent = claudeUsageReading('b', 100)
    const { session, weekly } = claudeUsageReading('b', 20)
    const { dispatch } = await restartedHost(
      { ...spent, ...LOST, monthly: spent.weekly },
      { session, weekly, monthly: null }
    )

    expect(await nextTwo(dispatch)).toEqual(['a', 'b'])
  })

  it('is judged by its last plan after a restart', async () => {
    const monthOnly = (read: ProviderRateLimits): ProviderRateLimits => ({
      ...read,
      ...LOST,
      monthly: read.weekly
    })
    const older = claudeUsageReading('b', 100, Date.now() - 60_000)
    const upgraded = await restartedHost(monthOnly(older), LOST, claudeUsageReading('b', 20))
    expect(await nextTwo(upgraded.dispatch)).toEqual(['a', 'b'])

    const samePlan = await restartedHost(monthOnly(older), LOST)
    expect(await nextTwo(samePlan.dispatch)).toEqual(['a', 'a'])
  })
})

describe('what a dispatch says about its choice', () => {
  it('logs a worker account by id with its reason and warning, and never its email', async () => {
    const logged = vi.spyOn(console, 'info').mockImplementation(() => {})
    const { dispatch, settings } = savedClaudeAccounts(readings([10, 20, 30, 40]), 'a')
    settings.pausedAccounts = { claude: ['b'] }

    const named = await dispatch({ worker: true, requested: 'b@example.test' })
    await dispatch({ worker: true })

    expect(named).toMatchObject({
      accountId: 'b',
      reason: 'requested',
      warning: 'Account b@example.test is paused; launching anyway.'
    })
    expect(logged.mock.calls.flat()).toEqual([
      '[accounts] claude worker dispatched to account b (requested); Account b is paused; launching anyway.',
      '[accounts] claude worker dispatched to account a (headroom)'
    ])
  })

  it('refuses a named account that must sign in again even while it is paused', async () => {
    const { dispatch, settings } = savedClaudeAccounts(readings([10, 20, 30, 40]), 'a')
    settings.pausedAccounts = { claude: ['b'] }
    settings.accountCooldowns = { claude: { c: Date.now() + 60_000 } }
    settings.claudeManagedAccounts = settings.claudeManagedAccounts.map((account) =>
      account.id === 'a' ? account : { ...account, signedOutAt: 2 }
    )

    await expect(dispatch({ requested: 'b' })).rejects.toThrow('Account b needs to sign in again.')
    await expect(dispatch({ requested: 'c' })).rejects.toThrow('Account c needs to sign in again.')
    await expect(dispatch({ requested: 'D@example.test' })).rejects.toThrow(
      'Account D@example.test needs to sign in again.'
    )
  })
})
