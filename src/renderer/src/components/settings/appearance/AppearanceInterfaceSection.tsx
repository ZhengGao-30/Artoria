import type React from 'react'

import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { UIZoomControl } from './UIZoomControl'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { getAnimeDecorationsEntries } from './appearance-anime-decorations-search'
import { AnimeDecorationsSetting } from './AnimeDecorationsSetting'
import { AnimeMotionSetting } from './AnimeMotionSetting'
import { SettingsSearchableSelect } from '../form-controls/SettingsSearchableSelect'
import { useShortcutKeyComboDetails } from '@/lib/keyboard/useShortcutLabel'
import { ShortcutHintList } from './AppearanceShortcutHintList'
import { AppFontFamilyControl } from './fonts/AppFontFamilyControl'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import {
  APPEARANCE_EDITOR_THEME_SETTING_ID,
  getCodeEditorThemeEntries,
  getThemeEntries,
  getTypographyEntries,
  getZoomEntries
} from './appearance-search'
import { SHOW_UI_LANGUAGE_SETTING } from '@/i18n/supported-languages'
import { useTranslate } from '@/i18n/use-translate'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import { AppearanceThemeSlotSelect, CodeEditorThemeSelect } from './themes/AppearanceThemeControl'
import { AppearanceThemeTiles } from './AppearanceThemeTiles'
import { AppearanceMainCharacterRow } from './AppearanceMainCharacterRow'
import { useIconThemePickerLabels } from './use-appearance-picker-labels'
import { AppearanceLanguageSetting } from './AppearanceLanguageSetting'

type AppearanceRowsProps = {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  /** The group's own title matched the search, so every row in it shows. */
  forceVisiblePrimary?: boolean
}

/** 主题: the three theme tiles, the light/dark theme slots and the plugin icon theme. */
export function AppearanceThemeRows({
  settings,
  updateSettings,
  applyTheme,
  forceVisiblePrimary = false
}: AppearanceRowsProps & {
  applyTheme: (theme: 'system' | 'dark' | 'light') => void
}): React.JSX.Element {
  const t = useTranslate()
  const iconThemes = useIconThemePickerLabels()
  const pluginIconThemes = iconThemes.themes
  const themeSlots = [
    {
      base: 'light' as const,
      title: t('auto.components.settings.AppearanceInterfaceSection.lightTheme', 'Light theme')
    },
    {
      base: 'dark' as const,
      title: t('auto.components.settings.AppearanceInterfaceSection.darkTheme', 'Dark theme')
    }
  ]
  const iconThemeTitle = t(
    'auto.components.settings.AppearanceInterfaceSection.pluginIconTheme.title',
    'Icon theme'
  )
  const themeEntry = getThemeEntries()[0]
  const themeLabel = t('auto.components.settings.AppearancePane.932ff1fbff', 'Theme')
  return (
    <>
      <SearchableSetting
        title={themeLabel}
        description={themeEntry?.description}
        keywords={themeEntry?.keywords ?? ['dark', 'light', 'system']}
        forceVisible={forceVisiblePrimary}
      >
        <div data-settings-row="" className="py-3.5">
          <AppearanceThemeTiles
            label={themeLabel}
            value={settings.theme}
            onChange={(theme) => {
              updateSettings({ theme })
              applyTheme(theme)
            }}
          />
        </div>
      </SearchableSetting>

      <AppearanceMainCharacterRow
        settings={settings}
        updateSettings={updateSettings}
        forceVisiblePrimary={forceVisiblePrimary}
      />

      {themeSlots.map((slot) => (
        <SearchableSetting
          key={slot.base}
          title={slot.title}
          description={t(
            'auto.components.settings.AppearanceInterfaceSection.themeSlot.description',
            'App colors for this mode.'
          )}
          keywords={[
            'plugin',
            'theme',
            'terminal',
            slot.base,
            ...translateSearchKeyword(
              'auto.components.settings.appearance.search.matchTerminal',
              'match terminal',
              undefined,
              t
            )
          ]}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={slot.title}
            control={
              <AppearanceThemeSlotSelect
                base={slot.base}
                label={slot.title}
                settings={settings}
                updateSettings={updateSettings}
              />
            }
          />
        </SearchableSetting>
      ))}

      {pluginIconThemes.length > 0 ? (
        <SearchableSetting
          title={iconThemeTitle}
          description={t(
            'auto.components.settings.AppearanceInterfaceSection.pluginIconTheme.description',
            'File and folder icons from an enabled plugin.'
          )}
          keywords={['plugin', 'icon', 'file', 'folder']}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={iconThemeTitle}
            control={
              <SettingsSearchableSelect
                ariaLabel={iconThemeTitle}
                value={
                  pluginIconThemes.find((theme) => theme.id === settings.pluginIconTheme)?.id ??
                  'built-in'
                }
                onValueChange={(value) =>
                  updateSettings({
                    pluginIconTheme:
                      pluginIconThemes.find((theme) => theme.id === value)?.id ?? null
                  })
                }
                searchPlaceholder={t(
                  'auto.components.settings.AppearanceInterfaceSection.pluginIconTheme.search',
                  'Search icon themes…'
                )}
                groups={[
                  {
                    key: 'icon-themes',
                    options: [
                      { value: 'built-in', label: iconThemes.builtIn },
                      ...pluginIconThemes.map((theme) => ({
                        value: theme.id,
                        label: iconThemes.labels.get(theme.id) ?? theme.label
                      }))
                    ]
                  }
                ]}
              />
            }
          />
        </SearchableSetting>
      ) : null}
    </>
  )
}

/** 二次元与动效: decorations, motion level and the drifting ambient layer. */
export function AppearanceAnimeRows({
  settings,
  updateSettings,
  forceVisiblePrimary = false
}: AppearanceRowsProps): React.JSX.Element {
  return (
    <>
      <AnimeDecorationsSetting
        entry={getAnimeDecorationsEntries()[0]}
        enabled={settings.animeDecorations !== false}
        deskPet={settings.animeDeskPet !== false}
        forceVisible={forceVisiblePrimary}
        updateSettings={updateSettings}
      />

      <AnimeMotionSetting
        settings={settings}
        forceVisible={forceVisiblePrimary}
        updateSettings={updateSettings}
      />
    </>
  )
}

/** 字体与缩放: interface font, UI zoom and language. */
export function AppearanceTypeRows({
  settings,
  updateSettings,
  fontSuggestions,
  onRequestFontSuggestions,
  forceVisiblePrimary = false
}: AppearanceRowsProps & {
  fontSuggestions: string[]
  onRequestFontSuggestions?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const zoomInKeyCombos = useShortcutKeyComboDetails('zoom.in')
  const zoomOutKeyCombos = useShortcutKeyComboDetails('zoom.out')
  const typographyEntry = getTypographyEntries()[0]
  const zoomEntry = getZoomEntries()[0]
  return (
    <>
      <SearchableSetting
        title={t('auto.components.settings.AppearancePane.657a7230a2', 'IDE font')}
        description={typographyEntry?.description}
        keywords={typographyEntry?.keywords ?? ['font', 'typeface', 'typography']}
        forceVisible={forceVisiblePrimary}
      >
        <SettingsRow
          label={t('auto.components.settings.AppearancePane.657a7230a2', 'IDE font')}
          control={
            <AppFontFamilyControl
              value={settings.appFontFamily}
              suggestions={fontSuggestions}
              updateSettings={updateSettings}
              onRequestSuggestions={onRequestFontSuggestions}
            />
          }
        />
      </SearchableSetting>

      {/* getZoomEntries is empty in paired browsers, where UI zoom is desktop-only. */}
      {zoomEntry ? (
        <SearchableSetting
          title={t('auto.components.settings.AppearancePane.173edfb768', 'UI zoom')}
          description={zoomEntry.description}
          keywords={zoomEntry.keywords}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={t('auto.components.settings.AppearancePane.173edfb768', 'UI zoom')}
            // Explain the shortcut and terminal exception; the zoom buttons already explain scaling.
            description={
              <>
                <ShortcutHintList combos={zoomInKeyCombos} /> /{' '}
                <ShortcutHintList combos={zoomOutKeyCombos} />{' '}
                {t(
                  'auto.components.settings.AppearancePane.ef89200c1f',
                  'when not in a terminal pane.'
                )}
              </>
            }
            control={<UIZoomControl />}
          />
        </SearchableSetting>
      ) : null}

      {SHOW_UI_LANGUAGE_SETTING ? (
        <AppearanceLanguageSetting
          uiLanguage={settings.uiLanguage}
          forceVisible={forceVisiblePrimary}
        />
      ) : null}
    </>
  )
}

/** The code editor theme for each app mode (编辑器与终端配色 also holds the terminal's rows). */
export function AppearanceEditorThemeRows({
  settings,
  updateSettings,
  forceVisiblePrimary = false
}: AppearanceRowsProps): React.JSX.Element {
  const t = useTranslate()
  const editorThemeEntry = getCodeEditorThemeEntries()[0]
  const editorThemeSlots = [
    {
      base: 'light' as const,
      title: t('settings.appearance.editorTheme.light', 'Light editor theme'),
      description: t(
        'settings.appearance.editorTheme.lightDescription',
        'Code editor, diff and notebook colors while the app is light.'
      )
    },
    {
      base: 'dark' as const,
      title: t('settings.appearance.editorTheme.dark', 'Dark editor theme'),
      description: t(
        'settings.appearance.editorTheme.darkDescription',
        'Code editor, diff and notebook colors while the app is dark.'
      )
    }
  ]
  return (
    <>
      {editorThemeSlots.map((slot) => (
        <SearchableSetting
          key={slot.base}
          // The light row comes first, so it stands for both editor theme rows.
          id={slot.base === 'light' ? APPEARANCE_EDITOR_THEME_SETTING_ID : undefined}
          title={slot.title}
          description={editorThemeEntry?.description}
          keywords={editorThemeEntry?.keywords ?? []}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={slot.title}
            description={slot.description}
            control={
              <CodeEditorThemeSelect
                base={slot.base}
                label={slot.title}
                settings={settings}
                updateSettings={updateSettings}
              />
            }
          />
        </SearchableSetting>
      ))}
    </>
  )
}
