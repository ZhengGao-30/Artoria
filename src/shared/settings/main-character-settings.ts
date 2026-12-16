/** 主角色: the app's face and its one accent colour. Only DeepSeek's accent is blue. */
export type MainCharacterId = 'artoria' | 'claude' | 'gpt' | 'gemini' | 'grok' | 'kimi' | 'deepseek'

export const MAIN_CHARACTER_IDS: readonly MainCharacterId[] = [
  'artoria',
  'claude',
  'gpt',
  'gemini',
  'grok',
  'kimi',
  'deepseek'
]

export const DEFAULT_MAIN_CHARACTER: MainCharacterId = 'artoria'

/** Local desktop appearance preference, composed into GlobalSettings. */
export type MainCharacterSettings = {
  mainCharacter: MainCharacterId
}

const LEGACY_ACCENT_TO_MAIN_CHARACTER: Readonly<Record<string, MainCharacterId>> = {
  gold: 'artoria',
  lilac: 'artoria',
  rose: 'gemini',
  jade: 'kimi'
}

export function isMainCharacterId(value: unknown): value is MainCharacterId {
  return typeof value === 'string' && (MAIN_CHARACTER_IDS as readonly string[]).includes(value)
}

/** v1 accentColor -> v2 main character: gold/lilac -> artoria, rose -> gemini, jade -> kimi; anything else -> null. */
export function mainCharacterFromLegacyAccent(accent: unknown): MainCharacterId | null {
  return typeof accent === 'string' && Object.hasOwn(LEGACY_ACCENT_TO_MAIN_CHARACTER, accent)
    ? LEGACY_ACCENT_TO_MAIN_CHARACTER[accent]
    : null
}

/** A valid mainCharacter wins; else the legacy accent's mapping; else the default. */
export function normalizeMainCharacter(value: unknown, legacyAccent?: unknown): MainCharacterId {
  if (isMainCharacterId(value)) {
    return value
  }
  return mainCharacterFromLegacyAccent(legacyAccent) ?? DEFAULT_MAIN_CHARACTER
}
