import { translate } from '@/i18n/i18n'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const getAgentModesPaneSearchEntries = createLocalizedCatalog(() => [
  {
    title: translate('settings.agentModes.search.title', 'Agent modes & routing'),
    description: translate(
      'settings.agentModes.search.description',
      'Configure Research Mode, Engineering Mode, custom model/effort routing, and interactive motion previews.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.agentModes.search.mode', 'agent mode'),
      ...translateSearchKeyword('settings.agentModes.search.research', 'research mode'),
      ...translateSearchKeyword('settings.agentModes.search.engineering', 'engineering mode'),
      ...translateSearchKeyword('settings.agentModes.search.routing', 'routing'),
      ...translateSearchKeyword('settings.agentModes.search.gemini', 'gemini'),
      ...translateSearchKeyword('settings.agentModes.search.claude', 'claude'),
      ...translateSearchKeyword('settings.agentModes.search.codex', 'codex'),
      ...translateSearchKeyword('settings.agentModes.search.deepseek', 'deepseek'),
      ...translateSearchKeyword('settings.agentModes.search.thinking', 'thinking effort'),
      ...translateSearchKeyword('settings.agentModes.search.motion', 'motion preview')
    ]
  }
])
