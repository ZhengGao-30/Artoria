import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dirsByAccount = new Map<string, string>()

vi.mock('../../claude-accounts/profiles/routing/claude-profile-installed-router', () => ({
  getClaudeProfileRouter: () => ({
    coveredBySystemDefault: () => false,
    accountHome: (accountId: string) => dirsByAccount.get(accountId) ?? join(tmpdir(), accountId)
  })
}))

vi.mock('../../claude-accounts/sign-in/claude-account-folder', () => ({
  claudeStateFile: (home: string) => join(home, '.claude.json'),
  readClaudeFolderLogin: () => ({ email: 'ok@example.test', accountUuid: 'u' })
}))

import { indexAccountUsageObservations } from '../../../shared/agent-usage/rate-limits/account-usage-observations'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import {
  dispatchLaunchAccount,
  type LaunchAccountDispatchHost,
  type LaunchAccountDispatchSettings
} from './launch-account-dispatch'
import { getLaunchAccountInFlight } from './launch-account-inflight'

function makeReading(
  accountId: string,
  usedPercent: number,
  updatedAt: number
): ProviderRateLimits {
  return {
    provider: 'claude',
    status: 'ok',
    updatedAt,
    error: null,
    usageMetadata: {
      readingAccount: { runtime: 'host', accountId, wslDistro: null }
    },
    session: {
      usedPercent,
      resetsAt: updatedAt + 3_600_000,
      windowMinutes: 300,
      resetDescription: null
    },
    weekly: {
      usedPercent,
      resetsAt: updatedAt + 86_400_000,
      windowMinutes: 10_080,
      resetDescription: null
    }
  }
}

describe('dispatchLaunchAccount pre-dispatch freshness & concurrent spread', () => {
  const dirs: string[] = []
  const cleanupHandles: (() => void)[] = []

  afterEach(() => {
    for (const release of cleanupHandles) {
      release()
    }
    cleanupHandles.length = 0
    for (const dir of dirs) {
      rmSync(dir, { recursive: true, force: true })
    }
    dirs.length = 0
  })

  it('refreshes stale inactive Claude quotas before dispatch and spreads concurrent launches by headroom', async () => {
    const dirA = mkdtempSync(join(tmpdir(), 'orca-dispatch-a-'))
    const dirB = mkdtempSync(join(tmpdir(), 'orca-dispatch-b-'))
    dirs.push(dirA, dirB)
    dirsByAccount.set('acct-a', dirA)
    dirsByAccount.set('acct-b', dirB)

    const now = Date.now()
    let refreshed = false
    const settings: LaunchAccountDispatchSettings = {
      accountAutoDispatch: true,
      activeClaudeManagedAccountId: 'acct-a',
      claudeManagedAccounts: [
        {
          id: 'acct-a',
          email: 'a@example.test',
          authMethod: 'subscription-oauth',
          managedAuthPath: dirA,
          managedAuthRuntime: 'host',
          createdAt: now - 10_000,
          updatedAt: now - 10_000,
          lastAuthenticatedAt: now - 10_000
        },
        {
          id: 'acct-b',
          email: 'b@example.test',
          authMethod: 'subscription-oauth',
          managedAuthPath: dirB,
          managedAuthRuntime: 'host',
          createdAt: now - 10_000,
          updatedAt: now - 10_000,
          lastAuthenticatedAt: now - 10_000
        }
      ]
    }

    // Before refresh, acct-a has fresh 85% left while acct-b has no cached reading (would score 50).
    // After refresh, acct-b reveals 95% left and must win even on a single launch.
    const fetchInactiveClaudeAccountsOnOpen = vi.fn(async () => {
      refreshed = true
    })

    const host: LaunchAccountDispatchHost = {
      getSettings: () => settings,
      getUsageRateLimits: () => ({
        cachedAccountUsage: () =>
          indexAccountUsageObservations(
            makeReading('acct-a', 15, Date.now()),
            refreshed
              ? [{ accountId: 'acct-b', rateLimits: makeReading('acct-b', 5, Date.now()) }]
              : []
          ),
        fetchInactiveClaudeAccountsOnOpen
      }),
      isTerminalRunningAgent: async () => true,
      terminalExists: () => true
    }

    const first = await dispatchLaunchAccount(host, { agent: 'claude' })
    expect(fetchInactiveClaudeAccountsOnOpen).toHaveBeenCalledTimes(1)
    expect(first?.accountId).toBe('acct-b')

    // acct-b still has more headroom, but it is busy, so the concurrent launch goes to acct-a.
    const handleB = `term-b-${Date.now()}`
    first?.attach(handleB)
    cleanupHandles.push(() => getLaunchAccountInFlight().release(handleB))

    const second = await dispatchLaunchAccount(host, { agent: 'claude' })
    expect(second?.accountId).toBe('acct-a')
    second?.attach(undefined)
  })
})
