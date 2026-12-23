import { subscriptionSpentUntil } from '../../../shared/agent-accounts/next-account-in-order'
import { normalizeProviderAccountOrder } from '../../../shared/agent-accounts/provider-account-order'
import type {
  LaunchAccountCandidate,
  LaunchAccountProvider
} from '../../../shared/agent-accounts/launch-account-selection'
import { hasAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { getObservedAccountUsage } from '../../../shared/agent-usage/rate-limits/account-usage-observations'
import { usageSignedOutAt } from '../../../shared/agent-usage/rate-limits/usage-sign-out'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import {
  buildUsageReadingSeriesKey,
  LOCAL_USAGE_READINGS_HOST_ID,
  type UsageReadingsSnapshot
} from '../../../shared/agent-usage/rate-limits/usage-readings-types'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { readPausedAccountIds } from '../../../shared/settings/paused-accounts'
import { getCachedGeminiAccountUsage } from '../../gemini/gemini-account-usage-cache'
import { getManagedDataAccountService } from '../../managed-data-accounts/service'
import type { RateLimitService } from '../../rate-limits/service/rate-limit-service'

export type LaunchAccountCandidateSettings = Partial<
  Pick<
    GlobalSettings,
    | 'claudeManagedAccounts'
    | 'codexManagedAccounts'
    | 'providerAccountOrder'
    | 'pausedAccounts'
    | 'accountCooldowns'
  >
>

type Observations = ReturnType<RateLimitService['cachedAccountUsage']>

/** Launches running on each account, and how many of them are workers. */
export type LaunchAccountLoad = {
  inFlight: ReadonlyMap<string, number>
  workers: ReadonlyMap<string, number>
}

type SavedAccount = {
  id: string
  email: string
  lastAuthenticatedAt: number
  /** When this account's login last changed; usage saved before it belongs to another login. */
  updatedAt: number
  signedOutAt?: number
  runtime: 'host' | 'wsl'
  authKnown: boolean
}

function savedAccounts(
  provider: LaunchAccountProvider,
  settings: LaunchAccountCandidateSettings
): SavedAccount[] {
  if (provider === 'gemini') {
    if (!hasAppEnvironment()) {
      return []
    }
    try {
      return getManagedDataAccountService()
        .list('gemini')
        .accounts.map((account) => ({
          id: account.id,
          email: account.integrations[0] ?? account.label,
          lastAuthenticatedAt: account.createdAt,
          updatedAt: account.createdAt,
          runtime: 'host' as const,
          authKnown: true
        }))
    } catch {
      return []
    }
  }
  const roster =
    provider === 'claude'
      ? (settings.claudeManagedAccounts ?? []).map((account) => ({
          id: account.id,
          email: account.email,
          lastAuthenticatedAt: account.lastAuthenticatedAt,
          updatedAt: account.updatedAt,
          signedOutAt: account.signedOutAt,
          runtime: account.managedAuthRuntime ?? 'host',
          authKnown: account.authMethod !== 'unknown'
        }))
      : (settings.codexManagedAccounts ?? []).map((account) => ({
          id: account.id,
          email: account.email,
          lastAuthenticatedAt: account.lastAuthenticatedAt,
          updatedAt: account.updatedAt,
          signedOutAt: account.signedOutAt,
          runtime: account.managedHomeRuntime ?? 'host',
          authKnown: true
        }))
  return [
    ...normalizeProviderAccountOrder(roster, settings.providerAccountOrder?.[provider])
  ].filter((account) => account.runtime === 'host')
}

const SPENDABLE_WINDOWS = ['session', 'weekly', 'monthly'] as const

/** Whether a window this host saw full has yet to reset, also after a failed read or a restart lost it. */
function lastKnownSpent(
  provider: LaunchAccountProvider,
  account: SavedAccount,
  reading: ProviderRateLimits | null,
  saved: UsageReadingsSnapshot | undefined,
  now: number
): boolean {
  if (reading?.status === 'unavailable') {
    return false
  }
  const kept = SPENDABLE_WINDOWS.flatMap((window) => reading?.[window] ?? [])
  if (kept.length > 0) {
    return kept.some((window) => window.usedPercent >= 100 && (window.resetsAt ?? 0) > now)
  }
  const last = SPENDABLE_WINDOWS.map((window) => {
    const key = buildUsageReadingSeriesKey(
      LOCAL_USAGE_READINGS_HOST_ID,
      provider,
      account.id,
      window
    )
    const [readAt, used, resetsAt] = saved?.series[key]?.points.at(-1) ?? [0, 0, 0]
    return { window, readAt, used, resetsAt: resetsAt ?? 0 }
  })
  const newest = Math.max(...last.map(({ readAt }) => readAt))
  return last.some(
    ({ window, readAt, used, resetsAt }) =>
      used >= 100 &&
      readAt * 1000 >= account.updatedAt &&
      resetsAt * 1000 > now &&
      // Only a plan without shorter windows reports a month, so a newer one of those replaced it.
      (window !== 'monthly' || readAt === newest)
  )
}

function unusableReason(
  provider: LaunchAccountProvider,
  account: SavedAccount,
  reading: ProviderRateLimits | null,
  saved: UsageReadingsSnapshot | undefined,
  paused: ReadonlySet<string>,
  cooldownUntil: number | undefined,
  now: number
): LaunchAccountCandidate['unusable'] {
  // Sign-in problems come first: a paused or limited account can still run a named launch.
  if (account.signedOutAt !== undefined && account.signedOutAt >= account.lastAuthenticatedAt) {
    return 'signed-out'
  }
  const signedOutAt = reading ? usageSignedOutAt(reading) : undefined
  if (signedOutAt !== undefined && signedOutAt >= account.lastAuthenticatedAt) {
    return 'needs-sign-in'
  }
  if (!account.authKnown) {
    return 'unknown-credentials'
  }
  if (paused.has(account.id)) {
    return 'paused'
  }
  if (cooldownUntil !== undefined && cooldownUntil > now) {
    return 'limited'
  }
  if (reading?.status !== 'ok') {
    return lastKnownSpent(provider, account, reading, saved, now) ? 'limited' : undefined
  }
  // undefined is room or unknown; null is spent with no known reset; a number is spent until then.
  return subscriptionSpentUntil(reading, undefined, now) === undefined ? undefined : 'limited'
}

function accountLoad(
  load: LaunchAccountLoad,
  accountId: string
): Pick<LaunchAccountCandidate, 'inFlight' | 'workers'> {
  return {
    inFlight: load.inFlight.get(accountId) ?? 0,
    workers: load.workers.get(accountId) ?? 0
  }
}

/** Host-runtime saved accounts in saved order, with the usage this host already holds for each. */
export function buildLaunchAccountCandidates(
  provider: LaunchAccountProvider,
  settings: LaunchAccountCandidateSettings,
  observations: Observations | undefined,
  load: LaunchAccountLoad,
  now: number,
  /** Why an account's own folder can't run a launch (no login yet), when the host can tell. */
  folderUnusable?: (accountId: string) => LaunchAccountCandidate['unusable'],
  savedReadings?: UsageReadingsSnapshot
): LaunchAccountCandidate[] {
  if (provider === 'gemini') {
    return savedAccounts('gemini', settings).map((account) => {
      const usage = getCachedGeminiAccountUsage(account.id)
      const limited =
        usage?.sessionUsedPercent !== null &&
        usage?.sessionUsedPercent !== undefined &&
        usage.sessionUsedPercent >= 100
      return {
        id: account.id,
        email: account.email,
        ...(limited ? { unusable: 'limited' as const } : {}),
        usage,
        ...accountLoad(load, account.id)
      }
    })
  }
  const paused = readPausedAccountIds(settings, provider)
  const cooldowns = settings.accountCooldowns?.[provider]
  return savedAccounts(provider, settings).map((account) => {
    const reading = observations
      ? getObservedAccountUsage(observations, {
          accountId: account.id,
          runtime: 'host',
          wslDistro: null
        })
      : null
    const reason = unusableReason(
      provider,
      account,
      reading,
      savedReadings,
      paused,
      cooldowns?.[account.id],
      now
    )
    const unusable =
      ((!reason || reason === 'paused' || reason === 'limited') && folderUnusable?.(account.id)) ||
      reason
    return {
      id: account.id,
      email: account.email,
      ...(unusable ? { unusable } : {}),
      usage:
        reading?.status === 'ok'
          ? {
              sessionUsedPercent: reading.session?.usedPercent ?? null,
              weeklyUsedPercent: reading.weekly?.usedPercent ?? null,
              updatedAt: reading.updatedAt
            }
          : null,
      ...accountLoad(load, account.id)
    }
  })
}
