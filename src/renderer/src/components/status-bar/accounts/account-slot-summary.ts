import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import { isCodexUsageSignInRequired } from '../../../../../shared/agent-accounts/codex/codex-auth-errors'
import type { OrderedAccountProvider } from '../../../../../shared/agent-accounts/provider-account-order'
import type { ProviderRateLimits } from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { isUsageWaitingForCli } from '../../../../../shared/agent-usage/status-copy/usage-waiting-for-cli'
import { getTightestUsageSection } from '../usage/usage-headline-sections'
import { getUsageRosterRowState, isConfirmedSignedOut } from '../usage/usage-roster-row-state'
import {
  getAccountSlotIds,
  getActiveAccountSlotId,
  type AccountSlotSettings,
  type AccountSlotUsage
} from './account-slot-order'

export type AccountSlotState = 'ok' | 'fetching' | 'waiting-run' | 'sign-in' | 'unavailable'
export type AccountSlotSummary = {
  id: string
  slotLabel: string
  active: boolean
  usedPercent: number | null
  state: AccountSlotState
  /** Why there is no percentage; never the account's email. */
  detail?: string
}
type SlotReading = Pick<AccountSlotSummary, 'usedPercent' | 'state' | 'detail'>

export function formatAccountSlotLabel(indexZeroBased: number, preferCjk: boolean): string {
  return preferCjk ? `账号${indexZeroBased + 1}` : `Acct ${indexZeroBased + 1}`
}

function summarizeReading(
  limits: ProviderRateLimits | null | undefined,
  isFetching: boolean,
  t: Translate
): SlotReading {
  const headline = limits ? getTightestUsageSection(limits, t) : null
  if (headline) {
    return { usedPercent: headline.window.usedPercent, state: 'ok' }
  }
  if (isFetching || limits?.status === 'fetching') {
    return { usedPercent: null, state: 'fetching' }
  }
  if (!limits) {
    return { usedPercent: null, state: 'unavailable' }
  }
  const detail = getUsageRosterRowState(limits, false, t).statusLabel
  const signedOut = isConfirmedSignedOut(limits) || isCodexUsageSignInRequired(limits)
  return {
    usedPercent: null,
    state: isUsageWaitingForCli(limits) ? 'waiting-run' : signedOut ? 'sign-in' : 'unavailable',
    ...(detail ? { detail } : {})
  }
}

function resolveManagedAccountSummaries(
  provider: OrderedAccountProvider,
  settings: AccountSlotSettings | null | undefined,
  usage: AccountSlotUsage | null | undefined,
  preferCjk: boolean,
  t: Translate
): AccountSlotSummary[] {
  const selected = usage?.[provider]
  const inactive =
    (provider === 'claude' ? usage?.inactiveClaudeAccounts : usage?.inactiveCodexAccounts) ?? []
  const activeId = getActiveAccountSlotId(provider, settings, usage)
  // Why: just after a switch, or on a WSL lane, the provider's reading is another account's.
  const readFor =
    selected?.usageMetadata?.readingAccount ?? selected?.usageMetadata?.attemptedAccount
  const selectedId = readFor?.accountId ?? activeId
  return getAccountSlotIds(provider, settings, usage).map((id, index) => {
    const cached = inactive.find((account) => account.accountId === id)
    const reading = selected && id === selectedId ? selected : cached?.rateLimits
    return {
      id,
      slotLabel: formatAccountSlotLabel(index, preferCjk),
      active: id === activeId,
      ...summarizeReading(reading, cached?.isFetching === true, t)
    }
  })
}

export function resolveClaudeAccountSummaries(
  settings: AccountSlotSettings | null | undefined,
  usage: AccountSlotUsage | null | undefined,
  preferCjk: boolean,
  t: Translate = translate
): AccountSlotSummary[] {
  return resolveManagedAccountSummaries('claude', settings, usage, preferCjk, t)
}

export function resolveCodexAccountSummaries(
  settings: AccountSlotSettings | null | undefined,
  usage: AccountSlotUsage | null | undefined,
  preferCjk: boolean,
  t: Translate = translate
): AccountSlotSummary[] {
  return resolveManagedAccountSummaries('codex', settings, usage, preferCjk, t)
}

/** Antigravity keeps its roster and each account's last read outcome in the usage snapshot. */
export function resolveAntigravityAccountSummaries(
  usage: AccountSlotUsage | null | undefined,
  preferCjk: boolean,
  t: Translate = translate
): AccountSlotSummary[] {
  return (usage?.antigravityAccounts ?? []).map((account, index) => {
    const limits = account.rateLimits ?? (account.active ? usage?.antigravity : null)
    const readStatus = usage?.inactiveAntigravityReads?.find(
      (read) => read.accountId === account.accountId
    )?.status
    const reading = summarizeReading(limits, readStatus === 'reading', t)
    const unread = reading.state === 'unavailable' && !account.active
    return {
      id: account.accountId,
      slotLabel: formatAccountSlotLabel(index, preferCjk),
      active: account.active,
      ...reading,
      ...(unread && readStatus === 'not-read' ? { state: 'waiting-run' as const } : {}),
      ...(unread && readStatus === 'sign-in-hold' ? { state: 'sign-in' as const } : {})
    }
  })
}
