import type { SettingsSearchEntry } from '../search/settings-search'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const getAnimeMotionEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
    title: translate('agShell.settings.animeMotion.title', 'Motion'),
    description: translate(
      'agShell.settings.animeMotion.description',
      'How much the anime touches move: off, subtle transitions, or lively idle effects. The launch animation plays at Subtle and Lively.'
    ),
    keywords: [
      ...translateSearchKeyword('agShell.settings.animeMotion.keywords.animation', 'animation'),
      ...translateSearchKeyword('agShell.settings.animeMotion.keywords.motion', 'motion'),
      ...translateSearchKeyword('agShell.settings.animeMotion.keywords.effects', 'effects')
    ]
  },
  {
    title: translate('agShell.settings.animeAmbient.title', 'Drifting specks'),
    description: translate(
      'agShell.settings.animeAmbient.description',
      'Faint white specks drift behind the title bar and sidebar in Night. Lively motion only.'
    ),
    keywords: [
      ...translateSearchKeyword('agShell.settings.animeAmbient.keywords.specks', 'specks'),
      ...translateSearchKeyword('agShell.settings.animeAmbient.keywords.stars', 'stars'),
      ...translateSearchKeyword('agShell.settings.animeAmbient.keywords.particles', 'particles')
    ]
  },
  {
    title: translate('agShell.settings.launchSound.title', 'Launch sound'),
    description: translate(
      'agShell.settings.launchSound.description',
      'Plays a short sound with the launch animation.'
    ),
    keywords: [
      ...translateSearchKeyword('agShell.settings.launchSound.keywords.sound', 'sound'),
      ...translateSearchKeyword('agShell.settings.launchSound.keywords.audio', 'audio'),
      ...translateSearchKeyword('agShell.settings.launchSound.keywords.startup', 'startup')
    ]
  }
])
