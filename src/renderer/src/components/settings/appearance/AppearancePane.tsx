import type React from 'react'
import { useLayoutEffect } from 'react'

import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'

import {
  AppearanceAnimeRows,
  AppearanceEditorThemeRows,
  AppearanceThemeRows,
  AppearanceTypeRows
} from './AppearanceInterfaceSection'
import { AppearanceWindowRows } from './AppearanceWindowRows'
import { AppearanceLivePreview } from './AppearanceLivePreview'
import { getAppearanceMainCharacterEntries } from './appearance-main-character-search'
import { getAnimeMotionEntries } from './appearance-anime-motion-search'
import { AppearanceWindowSidebarSection } from './AppearanceWindowSidebarSection'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { matchesSettingsSearch } from '../search/settings-search'
import { useAppStore } from '../../../store/index'
import {
  isWorktreeCardStyleInSettings,
  selectDrawsNewWorktreeCards
} from '@/store/appearance/worktree-card-style'
import { getWorktreeCardStyleEntry } from './appearance-worktree-card-style-search'
import { USAGE_PERCENTAGE_DISPLAY_SETTING_ID } from './appearance-usage-percentage-search'
import { getAppIconEntries } from './appearance-app-icon-search'
import {
  getCodeEditorThemeEntries,
  getLanguageEntries,
  getLayoutEntries,
  getStatusBarEntries,
  getThemeEntries,
  getTilingWindowModeEntry,
  getTitlebarEntries,
  getTypographyEntries,
  getZoomEntries
} from './appearance-search'
import { getMenuBarIconEntries, getSystemTrayEntries } from './appearance-system-presence-search'
import {
  getSidebarEntries,
  getLeftSidebarAppearanceEntry,
  getWorkspaceCardLayoutEntry
} from './appearance-sidebar-search'
import { getReduceVisualEffectsEntries } from './appearance-reduce-visual-effects-search'
import { getAnimeDecorationsEntries } from './appearance-anime-decorations-search'
import { getShowStatusBarEntries } from './appearance-show-status-bar-search'
import { getTerminalAppearanceSearchEntries } from '../terminal/terminal-search'
import { TerminalAppearanceSection } from '../terminal/appearance/TerminalAppearanceSection'
import type { UseTerminalConfigImportReturn } from '../terminal/configuration/useTerminalConfigImport'
import type { UseWarpThemeImportReturn } from '../terminal/themes/useWarpThemeImport'
import { AppIconSelector } from './AppIconSelector'
import { normalizeAppIconId } from '../../../../../shared/app-lifecycle/identity/app-icon'
import { getRendererAppPlatform } from '@/app-shell/platform/renderer-app-platform'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { SHOW_UI_LANGUAGE_SETTING } from '@/i18n/supported-languages'
import { useTranslate } from '@/i18n/use-translate'
import {
  LOCAL_SETTINGS_HOST_SCOPE,
  type SettingsHostScope
} from '../host-scope/settings-host-scope'

type AppearancePaneProps = {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  applyTheme: (theme: 'system' | 'dark' | 'light') => void
  fontSuggestions: string[]
  terminalFontSuggestions: string[]
  onRequestFontSuggestions?: () => void
  systemPrefersDark: boolean
  terminalConfigImport: UseTerminalConfigImportReturn
  warpThemes: UseWarpThemeImportReturn
  hostScope?: SettingsHostScope
}

export function AppearancePane({
  settings,
  updateSettings,
  applyTheme,
  fontSuggestions,
  terminalFontSuggestions,
  onRequestFontSuggestions,
  systemPrefersDark,
  terminalConfigImport,
  warpThemes,
  hostScope = LOCAL_SETTINGS_HOST_SCOPE
}: AppearancePaneProps): React.JSX.Element {
  const t = useTranslate()
  const searchQuery = useAppStore((state) => state.settingsSearchQuery)
  const appearanceAccordionDeepLink = useAppStore((state) => state.appearanceAccordionDeepLink)
  const clearAppearanceAccordionDeepLink = useAppStore(
    (state) => state.clearAppearanceAccordionDeepLink
  )
  const isWebClient = isWebClientLocation()
  // Web clients have no local system tray; require desktop Electron.
  const supportsSystemTray = ['win32', 'linux'].includes(getRendererAppPlatform()) && !isWebClient
  const isDesktopMac = getRendererAppPlatform() === 'darwin' && !isWebClient
  const tilingWindowModeEntry =
    getRendererAppPlatform() === 'linux' && !isWebClient ? getTilingWindowModeEntry(t) : undefined
  // The new card style ignores the layout, and switching it would reset the user's card picks.
  const drawsNewWorktreeCards = useAppStore(selectDrawsNewWorktreeCards)
  const workspaceCardLayoutEntry = drawsNewWorktreeCards ? undefined : getWorkspaceCardLayoutEntry()
  const worktreeCardStyleEntry = isWorktreeCardStyleInSettings(settings)
    ? getWorktreeCardStyleEntry()
    : undefined

  useLayoutEffect(() => {
    if (!appearanceAccordionDeepLink) {
      return
    }
    clearAppearanceAccordionDeepLink()
    const frameId = requestAnimationFrame(() => {
      document
        .getElementById(USAGE_PERCENTAGE_DISPLAY_SETTING_ID)
        ?.scrollIntoView({ block: 'nearest' })
    })
    return () => {
      cancelAnimationFrame(frameId)
    }
  }, [appearanceAccordionDeepLink, clearAppearanceAccordionDeepLink])
  const themeTitle = t('artoria.wp4.appearance.theme', 'Theme')
  const animeTitle = t('artoria.wp4.appearance.anime', 'Anime & motion')
  const typeTitle = t('artoria.wp4.appearance.type', 'Type & zoom')
  const colorsTitle = t('artoria.wp4.appearance.colors', 'Editor & terminal colours')
  const windowSidebarTitle = t(
    'auto.components.settings.AppearancePane.e90c5d745a',
    'Window & sidebar'
  )
  const windowSidebarSummary = t(
    'auto.components.settings.AppearancePane.windowSidebarSummary',
    'Sidebar, status bar, and file explorer'
  )

  const themeSearchEntries = [
    { title: themeTitle, keywords: ['plugin', 'theme', 'light', 'dark', 'icon', 'file', 'folder'] },
    ...getThemeEntries(),
    ...getAppearanceMainCharacterEntries()
  ]
  const animeSearchEntries = [
    { title: animeTitle },
    ...getAnimeDecorationsEntries(),
    ...getAnimeMotionEntries()
  ]
  const typeSearchEntries = [
    { title: typeTitle },
    ...getZoomEntries(),
    ...getTypographyEntries(),
    ...(SHOW_UI_LANGUAGE_SETTING ? getLanguageEntries() : [])
  ]
  const colorsSearchEntries = [
    { title: colorsTitle },
    ...getCodeEditorThemeEntries(),
    ...getTerminalAppearanceSearchEntries({
      showDesktopThemeImports: !isWebClient
    })
  ]
  const windowSearchEntries = [
    {
      title: windowSidebarTitle,
      description: windowSidebarSummary
    },
    ...getShowStatusBarEntries(),
    ...getStatusBarEntries(),
    ...getSidebarEntries(),
    ...getLayoutEntries(),
    ...getTitlebarEntries(),
    ...getReduceVisualEffectsEntries(),
    ...getSystemTrayEntries({ showSystemTray: supportsSystemTray }),
    ...getMenuBarIconEntries({ showMenuBarIcon: isDesktopMac }),
    ...(tilingWindowModeEntry ? [tilingWindowModeEntry] : []),
    getLeftSidebarAppearanceEntry(),
    ...(worktreeCardStyleEntry ? [worktreeCardStyleEntry] : []),
    ...(workspaceCardLayoutEntry ? [workspaceCardLayoutEntry] : [])
  ]

  const labelMatches = (title: string, description?: string): boolean =>
    matchesSettingsSearch(searchQuery, { title, description })
  const appIconMatches = matchesSettingsSearch(searchQuery, getAppIconEntries())
  const isSearching = searchQuery.trim() !== ''

  return (
    <div data-art-page-columns="">
      <div className="flex min-w-0 flex-col gap-[18px]">
        {matchesSettingsSearch(searchQuery, themeSearchEntries) ? (
          <SettingsGroup
            title={themeTitle}
            description={t(
              'artoria.wp4.appearance.themeNote',
              'Night is pure black and Dawn is white paper: one structure, only the light changes.'
            )}
          >
            <AppearanceThemeRows
              settings={settings}
              updateSettings={updateSettings}
              applyTheme={applyTheme}
              forceVisiblePrimary={labelMatches(themeTitle)}
            />
          </SettingsGroup>
        ) : null}

        {matchesSettingsSearch(searchQuery, animeSearchEntries) ? (
          <SettingsGroup
            title={animeTitle}
            description={t(
              'artoria.wp4.appearance.animeNote',
              'Artoria, the agents’ portraits and the starlit sky.'
            )}
          >
            <AppearanceAnimeRows
              settings={settings}
              updateSettings={updateSettings}
              forceVisiblePrimary={labelMatches(animeTitle)}
            />
          </SettingsGroup>
        ) : null}

        {matchesSettingsSearch(searchQuery, typeSearchEntries) ? (
          <SettingsGroup
            title={typeTitle}
            description={t(
              'artoria.wp4.appearance.typeNote',
              'The interface language lives here too.'
            )}
          >
            <AppearanceTypeRows
              settings={settings}
              updateSettings={updateSettings}
              fontSuggestions={fontSuggestions}
              onRequestFontSuggestions={onRequestFontSuggestions}
              forceVisiblePrimary={labelMatches(typeTitle)}
            />
          </SettingsGroup>
        ) : null}

        {matchesSettingsSearch(searchQuery, colorsSearchEntries) ? (
          <SettingsGroup
            title={colorsTitle}
            description={t(
              'artoria.wp4.appearance.colorsNote',
              'Code editor and terminal palettes for each mode.'
            )}
          >
            <AppearanceEditorThemeRows
              settings={settings}
              updateSettings={updateSettings}
              forceVisiblePrimary={labelMatches(colorsTitle)}
            />
            <TerminalAppearanceSection
              settings={settings}
              updateSettings={updateSettings}
              systemPrefersDark={systemPrefersDark}
              terminalFontSuggestions={terminalFontSuggestions}
              onRequestFontSuggestions={onRequestFontSuggestions}
              terminalConfigImport={terminalConfigImport}
              warpThemes={warpThemes}
              forceVisiblePrimary={labelMatches(colorsTitle)}
              hostScope={hostScope}
            />
          </SettingsGroup>
        ) : null}

        {matchesSettingsSearch(searchQuery, windowSearchEntries) ? (
          <SettingsGroup title={windowSidebarTitle} description={windowSidebarSummary}>
            <AppearanceWindowRows
              settings={settings}
              updateSettings={updateSettings}
              isDesktopMac={isDesktopMac}
              supportsSystemTray={supportsSystemTray}
              forceVisiblePrimary={labelMatches(windowSidebarTitle, windowSidebarSummary)}
            >
              <AppearanceWindowSidebarSection
                settings={settings}
                updateSettings={updateSettings}
                tilingWindowModeEntry={tilingWindowModeEntry}
                worktreeCardStyleEntry={worktreeCardStyleEntry}
                workspaceCardLayoutEntry={workspaceCardLayoutEntry}
                forceVisiblePrimary={labelMatches(windowSidebarTitle, windowSidebarSummary)}
              />
            </AppearanceWindowRows>
          </SettingsGroup>
        ) : null}

        {/* Keep the App Icon easter egg at the bottom instead of inside Advanced. */}
        {appIconMatches ? (
          <SettingsGroup>
            <SearchableSetting
              title={t('auto.components.settings.AppearancePane.907888cd09', 'App icon')}
              description={t(
                'auto.components.settings.AppearancePane.0cd9b8228f',
                'Choose the app icon shown in the Dock and window switcher.'
              )}
              keywords={getAppIconEntries().flatMap((entry) => [
                entry.title,
                entry.description ?? '',
                ...(entry.keywords ?? [])
              ])}
              className="py-4"
            >
              <AppIconSelector
                value={normalizeAppIconId(settings.appIcon)}
                onChange={(appIcon) => updateSettings({ appIcon })}
              />
            </SearchableSetting>
          </SettingsGroup>
        ) : null}
      </div>
      {isSearching ? null : (
        <aside aria-label={t('artoria.wp4.preview.live', 'Live preview')}>
          <AppearanceLivePreview theme={settings.theme} systemPrefersDark={systemPrefersDark} />
        </aside>
      )}
    </div>
  )
}
