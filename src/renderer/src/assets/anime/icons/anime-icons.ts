// Keep in sync with NAMES in config/scripts/assets/anime/import-anime-icons.mjs.
export const ANIME_ICON_NAMES = [
  'new-conversation',
  'automations',
  'tasks',
  'notifications',
  'plugins',
  'bots',
  'settings',
  'search',
  'skills',
  'artifacts',
  'mobile',
  'projects',
  'workspaces',
  'board',
  'help',
  'more',
  'terminal',
  'git',
  'home',
  'mode-research',
  'mode-engineering'
] as const

export type AnimeIconName = (typeof ANIME_ICON_NAMES)[number]

const FILES = import.meta.glob<string>('./icon-*.webp', {
  eager: true,
  query: '?url',
  import: 'default'
})

/** The icon's URL, or undefined when the import script has not written it (callers fall back to lucide). */
export function animeIconUrl(name: AnimeIconName): string | undefined {
  return FILES[`./icon-${name}.webp`]
}
