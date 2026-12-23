import type { LaunchAccountCandidate } from '../../../shared/agent-accounts/launch-account-selection'
import type { RateLimitService } from '../../rate-limits/service/rate-limit-service'

export type LaunchAccountDispatchRateLimits = Pick<RateLimitService, 'cachedAccountUsage'> &
  Partial<
    Pick<
      RateLimitService,
      | 'fetchInactiveClaudeAccountsOnOpen'
      | 'fetchInactiveCodexAccountsOnOpen'
      | 'inactiveAccountsPass'
      | 'getUsageReadings'
    >
  >

type RefreshedProvider = 'claude' | 'codex'

const PRE_DISPATCH_REFRESH_AFTER_MS = 10 * 60 * 1000
const PRE_DISPATCH_REFRESH_TIMEOUT_MS = 2_500

/** The refresh each provider's launches are waiting for, so parallel starts share one. */
const running = new Map<RefreshedProvider, Promise<void>>()

async function readUnselectedAccounts(
  provider: RefreshedProvider,
  rateLimits: LaunchAccountDispatchRateLimits
): Promise<void> {
  try {
    await (provider === 'claude'
      ? rateLimits.fetchInactiveClaudeAccountsOnOpen?.()
      : rateLimits.fetchInactiveCodexAccountsOnOpen?.())
    // The call above returns at once while a pass someone else started is still reading.
    await rateLimits.inactiveAccountsPass?.(provider)
  } catch {
    // A failed read leaves the readings this host already holds.
  }
}

function sharedRefresh(
  provider: RefreshedProvider,
  rateLimits: LaunchAccountDispatchRateLimits
): Promise<void> {
  const current = running.get(provider)
  if (current) {
    return current
  }
  const refresh = readUnselectedAccounts(provider, rateLimits).finally(() =>
    running.delete(provider)
  )
  running.set(provider, refresh)
  return refresh
}

/** Before an automatic pick between accounts with old readings, waits a bounded time for new ones. */
export async function refreshStaleLaunchUsage(
  provider: RefreshedProvider,
  candidates: readonly LaunchAccountCandidate[],
  rateLimits: LaunchAccountDispatchRateLimits,
  now: number
): Promise<void> {
  const usable = candidates.filter((candidate) => !candidate.unusable)
  if (
    usable.length < 2 ||
    usable.every(({ usage }) => usage && now - usage.updatedAt <= PRE_DISPATCH_REFRESH_AFTER_MS)
  ) {
    return
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      sharedRefresh(provider, rateLimits),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, PRE_DISPATCH_REFRESH_TIMEOUT_MS)
        timer.unref?.()
      })
    ])
  } finally {
    clearTimeout(timer)
  }
}
