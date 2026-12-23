import React from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Badge } from '@/components/ui/badge'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { UsagePercentageDisplay } from '../../../../../shared/agent-usage/display/usage-percentage-display'
import type {
  ProviderRateLimits,
  RateLimitState
} from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { useAppStore } from '../../../store/index'
import { usageTextClass } from '../usage/usage-health-tone'
import {
  formatBareUsagePercentage,
  formatUsagePercentageLabel
} from '../usage/usage-percentage-label'
import { getAccountSlotIds, type AccountSlotProvider } from './account-slot-order'
import {
  formatAccountSlotLabel,
  resolveAntigravityAccountSummaries,
  resolveClaudeAccountSummaries,
  resolveCodexAccountSummaries,
  type AccountSlotSummary
} from './account-slot-summary'

/** Names a saved account's row by its slot. One account, or another host's roster, needs no number. */
export function useAccountSlotLabel(
  provider: AccountSlotProvider,
  ownsAccounts: boolean
): (accountId: string | null) => string | undefined {
  const preferCjk = useIntlLocale().startsWith('zh')
  const ids = useAppStore(
    useShallow((s) => (ownsAccounts ? getAccountSlotIds(provider, s.settings, s.rateLimits) : []))
  )
  return (accountId) => {
    const index = accountId === null ? -1 : ids.indexOf(accountId)
    return ids.length > 1 && index !== -1 ? formatAccountSlotLabel(index, preferCjk) : undefined
  }
}

function slotValueText(
  { usedPercent, state }: AccountSlotSummary,
  display: UsagePercentageDisplay,
  t: Translate
): string {
  if (usedPercent !== null) {
    return formatBareUsagePercentage(usedPercent, display, t)
  }
  switch (state) {
    case 'fetching':
      return t('accounts.usageSlot.reading', 'Reading…')
    case 'waiting-run':
      return t('accounts.usageSlot.waitingRun', 'Pending')
    case 'sign-in':
      return t('accounts.usageSlot.signIn', 'Sign in')
    default:
      return '--'
  }
}

function slotTitle(
  summary: AccountSlotSummary,
  display: UsagePercentageDisplay,
  t: Translate
): string {
  const reading =
    summary.usedPercent !== null
      ? formatUsagePercentageLabel(summary.usedPercent, display, t)
      : summary.state === 'waiting-run'
        ? t('accounts.usageRead.waitingRun', 'Updates on next run')
        : summary.detail
  return [summary.slotLabel, reading].filter(Boolean).join(' · ')
}

/** Every saved account of one provider at a glance, numbered as in the switcher and the Duty Desk. */
export function AccountSlotStrip({
  provider,
  rateLimits,
  display
}: {
  provider: ProviderRateLimits['provider']
  rateLimits: RateLimitState
  display: UsagePercentageDisplay
}): React.JSX.Element | null {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const settings = useAppStore((s) => s.settings)
  const summaries =
    provider === 'claude'
      ? resolveClaudeAccountSummaries(settings, rateLimits, preferCjk, t)
      : provider === 'codex'
        ? resolveCodexAccountSummaries(settings, rateLimits, preferCjk, t)
        : provider === 'antigravity'
          ? resolveAntigravityAccountSummaries(rateLimits, preferCjk, t)
          : []
  if (summaries.length < 2) {
    return null
  }
  return (
    <span data-account-slots={provider} className="flex flex-wrap items-center gap-1 pl-[30px]">
      {summaries.map((summary) => (
        <Badge
          key={summary.id}
          variant="referenceLabel"
          data-account-slot={summary.slotLabel}
          data-slot-state={summary.state}
          title={slotTitle(summary, display, t)}
        >
          <span>{summary.slotLabel}</span>
          <span aria-hidden>·</span>
          <span
            className={cn(
              'tabular-nums',
              summary.usedPercent !== null && ['font-medium', usageTextClass(summary.usedPercent)]
            )}
          >
            {slotValueText(summary, display, t)}
          </span>
          {summary.active ? (
            <span className="text-foreground">
              <span aria-hidden>●</span>
              <span className="sr-only">
                {t('auto.components.status.bar.StatusBar.ff0fbe9311', 'Active')}
              </span>
            </span>
          ) : null}
        </Badge>
      ))}
    </span>
  )
}
