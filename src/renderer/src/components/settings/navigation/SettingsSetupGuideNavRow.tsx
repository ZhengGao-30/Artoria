import type React from 'react'
import { ListChecks } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { SettingsSetupGuideProgress } from '../setup-guide/settings-setup-guide-progress'

/** The 入门清单 row above the drawers: a plain nav row with its done/total count. */
export function SettingsSetupGuideNavRow({
  progress,
  setupActive,
  onSelect
}: {
  progress: SettingsSetupGuideProgress
  setupActive: boolean
  onSelect: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const total = Math.max(progress.total, 1)
  const done = Math.min(Math.max(progress.doneCount, 0), total)
  return (
    <button
      type="button"
      data-settings-nav-item=""
      data-art-settings-guide=""
      className={setupActive ? 'art-selected' : undefined}
      aria-current={setupActive ? 'page' : undefined}
      data-current={setupActive ? 'true' : undefined}
      aria-label={t(
        'auto.components.settings.SettingsSidebar.82db1b7de4',
        'Onboarding checklist, {{value0}} of {{value1}} done. Show setup guide.',
        { value0: progress.doneCount, value1: progress.total }
      )}
      onClick={onSelect}
    >
      <ListChecks aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {t('auto.components.settings.SettingsSidebar.6503182299', 'Onboarding checklist')}
      </span>
      <span aria-hidden data-art-guide-count="">
        {done}/{total}
      </span>
    </button>
  )
}
