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

type SavedAccount = {
  id: string
  email: string
  lastAuthenticatedAt: number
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
          signedOutAt: account.signedOutAt,
          runtime: account.managedAuthRuntime ?? 'host',
          authKnown: account.authMethod !== 'unknown'
        }))
      : (settings.codexManagedAccounts ?? []).map((account) => ({
          id: account.id,
          email: account.email,
          lastAuthenticatedAt: account.lastAuthenticatedAt,
          signedOutAt: account.signedOutAt,
          runtime: account.managedHomeRuntime ?? 'host',
          authKnown: true
        }))
  return [
    ...normalizeProviderAccountOrder(roster, settings.providerAccountOrder?.[provider])
  ].filter((account) => account.runtime === 'host')
}

function unusableReason(
  account: SavedAccount,
  reading: ProviderRateLimits | null,
  paused: ReadonlySet<string>,
  cooldownUntil: number | undefined,
  now: number
): LaunchAccountCandidate['unusable'] {
  if (paused.has(account.id)) {
    return 'paused'
  }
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
  if (cooldownUntil !== undefined && cooldownUntil > now) {
    return 'limited'
  }
  // undefined is room or unknown; null is spent with no known reset; a number is spent until then.
  return subscriptionSpentUntil(reading, undefined, now) === undefined ? undefined : 'limited'
}

/** Host-runtime saved accounts in saved order, with the usage this host already holds for each. */
export function buildLaunchAccountCandidates(
  provider: LaunchAccountProvider,
  settings: LaunchAccountCandidateSettings,
  observations: Observations | undefined,
  inFlight: ReadonlyMap<string, number>,
  now: number,
  /** Why an account's own folder can't run a launch (no login yet), when the host can tell. */
  folderUnusable?: (accountId: string) => LaunchAccountCandidate['unusable']
): LaunchAccountCandidate[] {
  if (provider === 'gemini') {
    return savedAccounts('gemini', settings).map((account) => {
      const usage = getCachedGeminiAccountUsage(account.id)
      const limited = usage?.sessionUsedPercent !== null && usage?.sessionUsedPercent !== undefined && usage.sessionUsedPercent >= 100
      return {
        id: account.id,
        email: account.email,
        ...(limited ? { unusable: 'limited' as const } : {}),
        usage,
        inFlight: inFlight.get(account.id) ?? 0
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
    const unusable =
      unusableReason(account, reading, paused, cooldowns?.[account.id], now) ??
      folderUnusable?.(account.id)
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
      inFlight: inFlight.get(account.id) ?? 0
    }
  })
}
