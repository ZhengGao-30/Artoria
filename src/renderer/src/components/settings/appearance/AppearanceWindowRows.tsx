import type React from 'react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroupDisclosure } from '../section-layout/SettingsGroupDisclosure'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { matchesSettingsSearch, normalizeSettingsSearchQuery } from '../search/settings-search'
import { useAppStore } from '../../../store/index'
import { useTranslate } from '@/i18n/use-translate'
import { ReduceVisualEffectsSetting } from './ReduceVisualEffectsSetting'
import { ShowStatusBarSetting } from './ShowStatusBarSetting'
import { getReduceVisualEffectsEntries } from './appearance-reduce-visual-effects-search'
import { getTitlebarEntries } from './appearance-search'
import { getMenuBarIconEntries, getSystemTrayEntries } from './appearance-system-presence-search'

type AppearanceWindowRowsProps = {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  forceVisiblePrimary?: boolean
  isDesktopMac: boolean
  supportsSystemTray: boolean
  /** Rows between the status bar switch and the Advanced disclosure. */
  children?: React.ReactNode
}

/** Window rows: the status bar switch, then the Advanced disclosure (titlebar, reduce effects, tray). */
export function AppearanceWindowRows({
  settings,
  updateSettings,
  isDesktopMac,
  supportsSystemTray,
  forceVisiblePrimary = false,
  children
}: AppearanceWindowRowsProps): React.JSX.Element {
  const t = useTranslate()
  const searchQuery = useAppStore((state) => state.settingsSearchQuery)
  const isSearching = normalizeSettingsSearchQuery(searchQuery).length > 0
  const menuBarIconEntry = getMenuBarIconEntries({ showMenuBarIcon: true })[0]
  const systemTrayEntry = getSystemTrayEntries({ showSystemTray: true })[0]
  const titlebarEntry = getTitlebarEntries()[0]
  const reduceVisualEffectsEntry = getReduceVisualEffectsEntries()[0]
  const advancedEntries = [
    ...getTitlebarEntries(),
    ...getReduceVisualEffectsEntries(),
    ...getSystemTrayEntries({ showSystemTray: supportsSystemTray }),
    ...getMenuBarIconEntries({ showMenuBarIcon: isDesktopMac })
  ]
  const showAdvanced = !isSearching || matchesSettingsSearch(searchQuery, advancedEntries)
  return (
    <>
      <ShowStatusBarSetting forceVisible={forceVisiblePrimary} updateSettings={updateSettings} />
      {children}

      {showAdvanced ? (
        <SettingsGroupDisclosure>
          <SearchableSetting
            title={t('auto.components.settings.AppearancePane.8063dd3b6b', 'Titlebar app name')}
            description={titlebarEntry?.description}
            keywords={titlebarEntry?.keywords ?? ['titlebar', 'orca', 'app', 'name']}
          >
            <SettingsSwitchRow
              label={t('auto.components.settings.AppearancePane.8063dd3b6b', 'Titlebar app name')}
              checked={settings.showTitlebarAppName}
              onChange={() =>
                updateSettings({ showTitlebarAppName: !settings.showTitlebarAppName })
              }
            />
          </SearchableSetting>

          <ReduceVisualEffectsSetting
            entry={reduceVisualEffectsEntry}
            enabled={settings.reduceVisualEffects === true}
            updateSettings={updateSettings}
          />

          {supportsSystemTray ? (
            <SearchableSetting
              title={t(
                'auto.components.settings.AppearancePane.95a5581f66',
                'Minimize to tray on close'
              )}
              description={systemTrayEntry?.description}
              keywords={systemTrayEntry?.keywords ?? ['tray', 'minimize', 'close']}
            >
              <SettingsSwitchRow
                label={t(
                  'auto.components.settings.AppearancePane.95a5581f66',
                  'Minimize to tray on close'
                )}
                // Explain the non-obvious platform restriction and keep-running consequence.
                description={t(
                  'auto.components.settings.AppearancePane.b707773a0d',
                  'When enabled, closing the window keeps Orca running in the system tray instead of quitting. On Linux, if a system tray host cannot be confirmed, the window is minimized instead.'
                )}
                checked={settings.minimizeToTrayOnClose === true}
                onChange={() =>
                  updateSettings({ minimizeToTrayOnClose: !settings.minimizeToTrayOnClose })
                }
              />
            </SearchableSetting>
          ) : null}

          {isDesktopMac ? (
            <SearchableSetting
              title={t('settings.appearance.menuBarIcon.026624e2ec', 'Show menu bar icon')}
              description={menuBarIconEntry?.description}
              keywords={menuBarIconEntry?.keywords ?? ['menu bar', 'status item', 'activity']}
            >
              <SettingsSwitchRow
                label={t('settings.appearance.menuBarIcon.026624e2ec', 'Show menu bar icon')}
                // Hiding the status item preserves Dock activation and close-keeps-running behavior.
                description={t(
                  'settings.appearance.menuBarIcon.description',
                  'Keep an Orca shortcut and activity indicator in the macOS menu bar.'
                )}
                checked={settings.showMenuBarIcon !== false}
                onChange={() =>
                  updateSettings({ showMenuBarIcon: settings.showMenuBarIcon === false })
                }
              />
            </SearchableSetting>
          ) : null}
        </SettingsGroupDisclosure>
      ) : null}
    </>
  )
}
