import {
  DEFAULT_ANIME_MOTION_LEVEL,
  normalizeAnimeMotionLevel,
  type AnimeMotionLevel
} from '../../../../shared/settings/anime-motion-settings'

export type LaunchSplashKind = 'full' | 'short' | 'none'

const SHOWN_KEY = 'artoria.launchSplashShown'
const LEVEL_KEY = 'artoria.launchSplashLevel'

/** The cinematic plays at subtle and lively, nothing when motion or effects are off; 'short' is only the
 * still-frame fallback for a clip that cannot play. */
export function launchSplashKind(
  level: AnimeMotionLevel,
  reduceEffects: boolean
): LaunchSplashKind {
  return level === 'off' || reduceEffects ? 'none' : 'full'
}

/** Decided before settings load, from the last launch's level, so the cover is part of the first paint. */
export function initialLaunchSplashKind(): LaunchSplashKind {
  try {
    if (window.sessionStorage.getItem(SHOWN_KEY) === '1') {
      return 'none'
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'none'
    }
    const cached = window.localStorage.getItem(LEVEL_KEY)
    return launchSplashKind(normalizeAnimeMotionLevel(cached ?? DEFAULT_ANIME_MOTION_LEVEL), false)
  } catch {
    return 'none'
  }
}

export function rememberLaunchSplashLevel(kind: LaunchSplashKind): void {
  try {
    window.localStorage.setItem(
      LEVEL_KEY,
      kind === 'full' ? 'lively' : kind === 'short' ? 'subtle' : 'off'
    )
  } catch {
    // Storage off: the next launch decides from the default level.
  }
}

export function markLaunchSplashShown(): void {
  try {
    window.sessionStorage.setItem(SHOWN_KEY, '1')
  } catch {
    // Storage off: a renderer reload may replay the splash, which is harmless.
  }
}
