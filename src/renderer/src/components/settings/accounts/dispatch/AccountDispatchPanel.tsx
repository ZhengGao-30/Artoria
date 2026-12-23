import { Star } from 'lucide-react'
import { useTransition } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { LaunchAccountProvider } from '../../../../../../shared/agent-accounts/launch-account-selection'
import { AgentIcon } from '../../../agent/icons/AgentIcon'
import { Button } from '../../../ui/button'
import { Progress } from '../../../ui/progress'
import { SettingsBadge, SettingsSwitchRow } from '../../form-controls/SettingsFormControls'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsGroup } from '../../section-layout/SettingsGroup'

export type AccountDispatchRow = {
  id: string
  label: string
  /** Percent used; null when this host has no reading for the window. */
  sessionUsed: number | null
  weeklyUsed: number | null
  /** Agent launches auto-dispatch sent here that are still running; null when the host can't say. */
  inFlight: number | null
  limited: boolean
  needsSignIn: boolean
  preferred: boolean
  next: boolean
}

export type AccountDispatchProviderRows = {
  provider: LaunchAccountProvider
  label: string
  rows: AccountDispatchRow[]
}

function QuotaBar({ label, used }: { label: string; used: number | null }): React.JSX.Element {
  const left = used === null ? null : Math.max(0, Math.round(100 - used))
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="w-12 shrink-0 text-[11px] uppercase text-muted-foreground">{label}</span>
      <Progress value={left ?? 0} aria-label={label} className="h-1.5 w-24" />
      <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
        {left === null ? '—' : `${left}%`}
      </span>
    </div>
  )
}

function DispatchAccountRow({
  row,
  onPrefer
}: {
  row: AccountDispatchRow
  onPrefer: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const preferLabel = row.preferred
    ? t('accounts.dispatch.unprefer', 'Stop preferring this account')
    : t('accounts.dispatch.prefer', 'Prefer this account')
  return (
    <div data-settings-row="" className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
      <div className="flex min-w-0 grow basis-40 items-center gap-1.5">
        <span className="truncate text-[13px]">{row.label}</span>
        {row.next ? (
          <SettingsBadge tone="accent">{t('accounts.dispatch.next', 'Next')}</SettingsBadge>
        ) : null}
        {row.needsSignIn ? (
          <SettingsBadge tone="muted">
            {t('accounts.dispatch.needsSignIn', 'Needs sign-in')}
          </SettingsBadge>
        ) : null}
        {row.limited ? (
          <SettingsBadge tone="muted">{t('accounts.dispatch.limited', 'Limited')}</SettingsBadge>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <QuotaBar label={t('accounts.dispatch.session', '5h')} used={row.sessionUsed} />
        <QuotaBar label={t('accounts.dispatch.weekly', 'Week')} used={row.weeklyUsed} />
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <span className="w-20 text-xs tabular-nums text-muted-foreground">
          {row.inFlight === null
            ? '—'
            : t('accounts.dispatch.running', '{{count}} running', { count: row.inFlight })}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={preferLabel}
          aria-pressed={row.preferred}
          title={preferLabel}
          onClick={onPrefer}
        >
          <Star className={cn('size-3.5', row.preferred && 'fill-current')} />
        </Button>
      </div>
    </div>
  )
}

export function AccountDispatchPanel({
  enabled,
  onToggle,
  providers,
  onPrefer
}: {
  enabled: boolean
  onToggle: (on: boolean) => Promise<void> | void
  providers: readonly AccountDispatchProviderRows[]
  onPrefer: (provider: LaunchAccountProvider, accountId: string | null) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [saving, startTransition] = useTransition()
  const title = t('accounts.dispatch.title', 'Dispatch launches by quota')
  return (
    <div id="accounts-dispatch" className="scroll-mt-6 space-y-6">
      <SettingsGroup>
        <SearchableSetting title={title} forceVisible>
          <SettingsSwitchRow
            label={title}
            description={t(
              'accounts.dispatch.description',
              'New orchestration workers, agent terminals and automations that run in a terminal use each provider’s saved account with the most quota left, and workers running at the same time spread across accounts. Limited, paused and signed-out accounts are skipped. Chats use the account you selected.'
            )}
            setting="accountAutoDispatch"
            checked={enabled}
            disabled={saving}
            onChange={() => startTransition(() => onToggle(!enabled))}
          />
        </SearchableSetting>
      </SettingsGroup>
      {providers.map((group) => (
        <SettingsGroup
          key={group.provider}
          title={
            <span className="inline-flex items-center gap-2">
              <AgentIcon agent={group.provider} size={16} variant="brand" />
              {group.label}
            </span>
          }
          description={t(
            'accounts.dispatch.providerDescription',
            'Quota left per account. Star an account to keep using it while it has quota.'
          )}
        >
          {group.rows.map((row) => (
            <DispatchAccountRow
              key={row.id}
              row={row}
              onPrefer={() => onPrefer(group.provider, row.preferred ? null : row.id)}
            />
          ))}
        </SettingsGroup>
      ))}
    </div>
  )
}
