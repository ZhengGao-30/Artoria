import type { SettingsSearchEntry } from '../search/settings-search'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'

// The v1 accent row's id, kept so old deep links still land on 主角色.
export const APPEARANCE_MAIN_CHARACTER_SETTING_ID = 'appearance-accent-color'

export const getAppearanceMainCharacterEntries = createLocalizedCatalog(
  (): SettingsSearchEntry[] => [
    {
      title: translate('artoria.c1.mainCharacter.title', 'Main character'),
      description: translate(
        'artoria.c1.mainCharacter.description',
        'Buttons, focus, selection and switches use her colour; the landing shows her portrait.'
      ),
      keywords: [
        ...translateSearchKeyword('artoria.c1.mainCharacter.keywords.character', 'character', {
          aliases: ['main character', '主角色', '角色']
        }),
        ...translateSearchKeyword('artoria.c1.mainCharacter.keywords.accent', 'accent', {
          aliases: ['强调色', 'color', 'colour', 'theme colour', 'theme color']
        }),
        'Artoria',
        'Claude',
        'GPT',
        'Gemini',
        'Grok',
        'Kimi',
        'DeepSeek'
      ]
    }
  ]
)
