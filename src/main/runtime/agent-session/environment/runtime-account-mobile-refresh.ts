import type { RuntimeTargetUsageProvider } from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { withTimeout } from '../../../../shared/concurrency/promise-timeout-fallback'
import { withCodexUsageRetry } from '../../../rate-limits/providers/codex/codex-usage-refresh-retry'
import type { RateLimitService } from '../../../rate-limits/service/rate-limit-service'

export async function refreshAccountsForMobile(
  rateLimits: RateLimitService,
  displayedAccounts?: readonly RuntimeTargetUsageProvider[]
): Promise<void> {
  const refresh = () =>
    Promise.allSettled([
      rateLimits.refresh(displayedAccounts, true),
      rateLimits.fetchInactiveCodexAccountsOnOpen()
    ])
  // Only the phone's Refresh names its displayed accounts; the stream's fallback refresh does not.
  const refreshed = displayedAccounts ? withCodexUsageRetry(refresh) : refresh()
  // Keep the RPC within the mobile 30s timeout while slow reads finish and stream their results.
  await withTimeout(refreshed, 20_000, undefined)
  void rateLimits.fetchInactiveAntigravityAccountsOnOpen().catch(() => {})
}

export async function refreshAccountsForMobileSubscriber(
  rateLimits: RateLimitService
): Promise<void> {
  await Promise.allSettled([
    rateLimits.refreshIfStale(),
    rateLimits.fetchInactiveClaudeAccountsOnOpen(),
    rateLimits.fetchInactiveCodexAccountsOnOpen()
  ])
}
