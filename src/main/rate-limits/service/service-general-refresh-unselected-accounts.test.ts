import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import type * as ClaudeActiveUsageFetch from '../providers/claude/claude-active-usage-fetch'
import { OAuthUsageError } from '../providers/claude/claude-oauth-usage-error'
import { fetchClaudeOAuthUsage } from '../providers/claude/claude-oauth-usage-request'
import { fetchCodexRateLimits } from '../providers/codex/codex-fetcher'
import { refreshAccountsForMobile } from '../../runtime/agent-session/environment/runtime-account-mobile-refresh'
import { RateLimitService } from './rate-limit-service'

const START = Date.parse('2026-11-28T12:00:00Z')

vi.mock('../providers/claude/claude-oauth-credentials', () => ({
  readClaudeOAuthCredentials: async () => ({
    token: 'expired-token',
    accessTokenExpiresAt: Date.parse('2026-11-28T11:00:00Z'),
    hasRefreshableCredentials: true,
    source: 'credentials-file'
  }),
  resolveClaudeOAuthCredentialReadOptions: () => undefined
}))
vi.mock('../providers/claude/claude-oauth-usage-request', () => ({
  fetchClaudeOAuthUsage: vi.fn()
}))
// Only the selected account's own read is stubbed; an unselected one runs the real read.
vi.mock('../providers/claude/claude-active-usage-fetch', async (importOriginal) => {
  const actual = await importOriginal<typeof ClaudeActiveUsageFetch>()
  return {
    fetchActiveClaudeRateLimits: async (
      options?: Parameters<typeof actual.fetchActiveClaudeRateLimits>[0]
    ) =>
      options?.authPreparation?.configDir === '/accounts/idle'
        ? actual.fetchActiveClaudeRateLimits(options)
        : reading('claude', 10)
  }
})
vi.mock('../providers/claude/claude-reset-grants', () => ({
  fetchClaudeResetGrants: async () => null
}))
vi.mock('../providers/codex/codex-fetcher', () => ({ fetchCodexRateLimits: vi.fn() }))
vi.mock('../providers/grok/grok-auth', () => ({
  readGrokAuthSession: () => ({ status: 'missing' })
}))
vi.mock('../../claude-accounts/profiles/routing/claude-profile-installed-router', () => ({
  getClaudeProfileRouter: () => ({
    userConfigDir: () => '/home/person/.claude',
    accountUsagePreparation: (id: string) => ({
      configDir: `/accounts/${id}`,
      envPatch: { CLAUDE_CONFIG_DIR: `/accounts/${id}` },
      provenance: 'managed'
    })
  }),
  getClaudeWslProfileRouter: () => null
}))
vi.mock('../../minimax/minimax-cookie-store', () => ({
  hasMiniMaxSessionCookie: async () => false
}))
vi.mock('../../minimax/minimax-api-key-store', () => ({ hasMiniMaxApiKey: async () => false }))
vi.mock('../../zcode/zcode-plan-api-key-store', () => ({ hasZcodePlanApiKey: async () => false }))

function reading(provider: 'claude' | 'codex', usedPercent: number): ProviderRateLimits {
  return {
    provider,
    session: { usedPercent, windowMinutes: 300, resetsAt: null, resetDescription: null },
    weekly: null,
    updatedAt: Date.now(),
    error: null,
    status: 'ok'
  }
}

function claudeService(): RateLimitService {
  const service = new RateLimitService()
  service.setProviderUsagePolicyResolver((provider) =>
    provider === 'claude' ? 'enabled' : 'disabled'
  )
  service.setInactiveClaudeAccountsResolver(() => [{ id: 'idle' }])
  return service
}

beforeEach(() => {
  vi.useFakeTimers({ now: START })
})

afterEach(() => {
  vi.useRealTimers()
  vi.mocked(fetchClaudeOAuthUsage).mockReset()
  vi.mocked(fetchCodexRateLimits).mockReset()
})

it('reads an unselected account on every general refresh except while its Retry-After runs', async () => {
  const service = claudeService()
  vi.mocked(fetchClaudeOAuthUsage)
    .mockImplementation(async () => reading('claude', 30))
    .mockRejectedValueOnce(new OAuthUsageError('rate limited', 429, true, 300_000))
  const readsAfter = async (elapsedMs: number): Promise<number> => {
    vi.setSystemTime(START + elapsedMs)
    await service.refresh()
    return vi.mocked(fetchClaudeOAuthUsage).mock.calls.length
  }
  expect(await readsAfter(0)).toBe(1)
  expect(await readsAfter(10_000)).toBe(1)
  expect(await readsAfter(301_000)).toBe(2)
  // Within the minute that a background pass would skip.
  expect(await readsAfter(311_000)).toBe(3)
})

it('does not send a rejected token again on a general refresh', async () => {
  const service = claudeService()
  vi.mocked(fetchClaudeOAuthUsage).mockRejectedValue(
    new OAuthUsageError('OAuth API returned 401', 401, true)
  )
  await service.refresh()
  vi.setSystemTime(START + 120_000)
  await service.refresh()
  expect(fetchClaudeOAuthUsage).toHaveBeenCalledTimes(1)
})

it('reads a login the selected account shares again on the phone Refresh, past its Retry-After', async () => {
  const service = claudeService()
  service.setClaudeAuthPreparationResolver(async () => ({
    configDir: '/accounts/idle',
    envPatch: { CLAUDE_CONFIG_DIR: '/accounts/idle' },
    provenance: 'managed:selected'
  }))
  const unselected = async () =>
    (await service.getState()).inactiveClaudeAccounts[0]?.rateLimits?.session?.usedPercent
  vi.mocked(fetchClaudeOAuthUsage).mockImplementation(async () => reading('claude', 30))
  await service.refresh()
  expect(await unselected()).toBe(30)
  vi.setSystemTime(START + 10_000)
  vi.mocked(fetchClaudeOAuthUsage).mockImplementation(async () => reading('claude', 60))
  await refreshAccountsForMobile(service, ['claude'])
  expect(await unselected()).toBe(60)
})

it('reads the later Codex accounts when one home cannot be resolved', async () => {
  const service = new RateLimitService()
  service.setProviderUsagePolicyResolver(() => 'enabled')
  service.setInactiveCodexAccountsResolver(() =>
    ['broken', 'good'].map((id) => ({
      id,
      readingAccount: { accountId: id, runtime: 'host' as const, wslDistro: null },
      resolveHome: () => {
        if (id === 'broken') {
          throw new Error('EACCES')
        }
        return { kind: 'ready' as const, managedHomePath: `/codex-accounts/${id}/home` }
      }
    }))
  )
  vi.mocked(fetchCodexRateLimits).mockImplementation(async () => reading('codex', 20))
  await service.fetchInactiveCodexAccountsOnOpen()
  expect(
    (await service.getState()).inactiveCodexAccounts.map((account) => [
      account.accountId,
      account.rateLimits?.session?.usedPercent
    ])
  ).toEqual([['good', 20]])
})

it.each(['claude', 'codex'] as const)(
  'lets a caller wait for the %s accounts another caller is already reading',
  async (provider) => {
    const service = new RateLimitService()
    service.setProviderUsagePolicyResolver(() => 'enabled')
    service.setInactiveClaudeAccountsResolver(() => [{ id: 'idle' }])
    service.setInactiveCodexAccountsResolver(() => [
      {
        id: 'idle',
        readingAccount: { accountId: 'idle', runtime: 'host', wslDistro: null },
        resolveHome: () => ({ kind: 'ready', managedHomePath: '/codex-accounts/idle/home' })
      }
    ])
    const answer = Promise.withResolvers<ProviderRateLimits>()
    vi.mocked(fetchClaudeOAuthUsage).mockReturnValue(answer.promise)
    vi.mocked(fetchCodexRateLimits).mockReturnValue(answer.promise)
    const open = (): Promise<void> =>
      provider === 'claude'
        ? service.fetchInactiveClaudeAccountsOnOpen()
        : service.fetchInactiveCodexAccountsOnOpen()
    const first = open()
    await open()
    let finished = false
    const waiting = service.inactiveAccountsPass(provider).then(() => {
      finished = true
    })
    await vi.advanceTimersByTimeAsync(50)
    expect(finished).toBe(false)
    answer.resolve(reading(provider, 20))
    await waiting
    const state = await service.getState()
    const [account] =
      provider === 'claude' ? state.inactiveClaudeAccounts : state.inactiveCodexAccounts
    expect(account?.rateLimits?.session?.usedPercent).toBe(20)
    await first
  }
)
