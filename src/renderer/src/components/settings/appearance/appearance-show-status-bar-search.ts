import type { SettingsSearchEntry } from '../search/settings-search'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import { getAnimeDecorationsEntries } from './appearance-anime-decorations-search'
import { getAnimeMotionEntries } from './appearance-anime-motion-search'

export const getShowStatusBarEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
    title: translate('agShell.settings.showStatusBar.title', 'Show status bar'),
    description: translate(
      'agShell.settings.showStatusBar.description',
      'Show the bar along the bottom of the window with usage, ports and update notices.'
    ),
    keywords: [
      ...translateSearchKeyword('agShell.settings.showStatusBar.keywords.statusBar', 'status bar'),
      ...translateSearchKeyword('agShell.settings.showStatusBar.keywords.footer', 'footer')
    ]
  }
])

/** Anime decorations and Show status bar, the two shell switches, in their Appearance order. */
export function getShellChromeEntries(): SettingsSearchEntry[] {
  return [...getAnimeDecorationsEntries(), ...getAnimeMotionEntries(), ...getShowStatusBarEntries()]
}
