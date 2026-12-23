import {
  normalizeProviderAccountOrder,
  type OrderedAccountProvider
} from '../../../../../shared/agent-accounts/provider-account-order'
import type { RateLimitState } from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'

export type AccountSlotProvider = OrderedAccountProvider | 'antigravity'

/** Optional fields: a settings snapshot that has not loaded its roster has no slots. */
export type AccountSlotSettings = Partial<
  Pick<
    GlobalSettings,
    | 'claudeManagedAccounts'
    | 'codexManagedAccounts'
    | 'activeClaudeManagedAccountId'
    | 'activeClaudeManagedAccountIdsByRuntime'
    | 'activeCodexManagedAccountId'
    | 'activeCodexManagedAccountIdsByRuntime'
    | 'providerAccountOrder'
  >
>
export type AccountSlotUsage = Partial<
  Pick<
    RateLimitState,
    | 'claude'
    | 'codex'
    | 'antigravity'
    | 'inactiveClaudeAccounts'
    | 'inactiveCodexAccounts'
    | 'antigravityAccounts'
    | 'inactiveAntigravityReads'
  >
>

/** Saved account ids in the one order every surface numbers its slots by. */
export function getAccountSlotIds(
  provider: AccountSlotProvider,
  settings: AccountSlotSettings | null | undefined,
  usage: AccountSlotUsage | null | undefined
): string[] {
  if (provider === 'antigravity') {
    return (usage?.antigravityAccounts ?? []).map((account) => account.accountId)
  }
  const accounts: readonly { id: string }[] =
    (provider === 'claude' ? settings?.claudeManagedAccounts : settings?.codexManagedAccounts) ?? []
  return normalizeProviderAccountOrder(accounts, settings?.providerAccountOrder?.[provider]).map(
    (account) => account.id
  )
}

/** The saved account this device's own launches follow; null is the system login. */
export function getActiveAccountSlotId(
  provider: AccountSlotProvider,
  settings: AccountSlotSettings | null | undefined,
  usage: AccountSlotUsage | null | undefined
): string | null {
  if (provider === 'antigravity') {
    return usage?.antigravityAccounts?.find((account) => account.active)?.accountId ?? null
  }
  return (
    (provider === 'claude'
      ? (settings?.activeClaudeManagedAccountIdsByRuntime?.host ??
        settings?.activeClaudeManagedAccountId)
      : (settings?.activeCodexManagedAccountIdsByRuntime?.host ??
        settings?.activeCodexManagedAccountId)) ?? null
  )
}
