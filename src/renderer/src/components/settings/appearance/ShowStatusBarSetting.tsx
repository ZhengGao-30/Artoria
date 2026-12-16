import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { selectStatusBarShown, showStatusBar } from '@/components/status-bar/status-bar-shown'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { getShowStatusBarEntries } from './appearance-show-status-bar-search'

export function ShowStatusBarSetting({
  forceVisible,
  updateSettings
}: {
  forceVisible?: boolean
  updateSettings: (updates: Partial<GlobalSettings>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const entry = getShowStatusBarEntries()[0]
  // Reflect what renders, so a View > Status Bar hide reads as off instead of a stuck "on".
  const shown = useAppStore(selectStatusBarShown)
  return (
    <SearchableSetting
      title={entry.title}
      description={entry.description}
      keywords={entry.keywords}
      forceVisible={forceVisible}
    >
      <SettingsSwitchRow
        label={t('agShell.settings.showStatusBar.title', 'Show status bar')}
        description={entry.description}
        checked={shown}
        onChange={() => {
          if (shown) {
            updateSettings({ showStatusBar: false })
          } else {
            // Also clears an earlier View > Status Bar hide, so turning the switch on always shows the bar.
            showStatusBar(useAppStore.getState())
          }
        }}
      />
    </SearchableSetting>
  )
}
