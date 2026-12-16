import type { SettingsSearchEntry } from '../search/settings-search'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const getAnimeDecorationsEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
    title: translate('settings.appearance.animeDecorations.title', 'Anime decorations'),
    description: translate(
      'settings.appearance.animeDecorations.description',
      'Show anime mascots, agent avatars and animated backgrounds.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.appearance.animeDecorations.keywords.anime', 'anime'),
      ...translateSearchKeyword('settings.appearance.animeDecorations.keywords.mascot', 'mascot'),
      ...translateSearchKeyword('settings.appearance.animeDecorations.keywords.avatar', 'avatar'),
      ...translateSearchKeyword(
        'settings.appearance.animeDecorations.keywords.animation',
        'animation'
      )
    ]
  },
  {
    title: translate('agShell.settings.deskPet.title', 'Show desk pet'),
    description: translate(
      'agShell.settings.deskPet.description',
      'Artoria stands at the foot of the sidebar and tells you what the agent team is doing. Drag her anywhere; double-click sends her home.'
    ),
    keywords: [
      ...translateSearchKeyword('agShell.settings.deskPet.keywords.pet', 'pet'),
      ...translateSearchKeyword('agShell.settings.deskPet.keywords.artoria', 'Artoria'),
      ...translateSearchKeyword('agShell.settings.deskPet.keywords.mascot', 'mascot')
    ]
  }
])
