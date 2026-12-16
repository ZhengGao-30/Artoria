/** How much decorative anime motion the UI plays; `off` keeps every effect static. */
export type AnimeMotionLevel = 'off' | 'subtle' | 'lively'

export const ANIME_MOTION_LEVELS: readonly AnimeMotionLevel[] = ['off', 'subtle', 'lively']

export const DEFAULT_ANIME_MOTION_LEVEL: AnimeMotionLevel = 'lively'

export function isAnimeMotionLevel(value: unknown): value is AnimeMotionLevel {
  return typeof value === 'string' && (ANIME_MOTION_LEVELS as readonly string[]).includes(value)
}

export function normalizeAnimeMotionLevel(value: unknown): AnimeMotionLevel {
  return isAnimeMotionLevel(value) ? value : DEFAULT_ANIME_MOTION_LEVEL
}

/** The fork's anime look, motion and launch switches, part of the global settings. */
export type AnimeSettings = {
  /** Shows anime mascots, avatars and decorative animations. */
  animeDecorations: boolean
  /** How much decorative anime motion plays; only applies while animeDecorations is on. */
  animeMotion: AnimeMotionLevel
  /** Drifting petals and stars behind the shell at the lively motion level. */
  animeAmbient: boolean
  /** Artoria's desk pet at the foot of the sidebar; only shows while animeDecorations is on. */
  animeDeskPet: boolean
  /** Plays the short launch sound with the launch animation. */
  launchSound: boolean
}
