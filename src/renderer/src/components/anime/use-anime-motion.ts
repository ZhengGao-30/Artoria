import { useSyncExternalStore } from 'react'
import { useAppStore } from '@/store'
import { useMediaQuery } from '@/hooks/use-media-query'
import {
  DEFAULT_ANIME_MOTION_LEVEL,
  normalizeAnimeMotionLevel,
  type AnimeMotionLevel
} from '../../../../shared/settings/anime-motion-settings'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const REDUCED_TRANSPARENCY_QUERY = '(prefers-reduced-transparency: reduce)'

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

function readReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

/** True when the OS asks for reduced motion; opacity fades are still fine, movement is not. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false)
}

/** Effective decorative motion: `off` when anime decorations are off, the OS asks for reduced motion,
 *  or Reduce Visual Effects (or the OS reduced-transparency preference) is on, so JS-driven effects
 *  stop along with the CSS ones that `:root[data-reduce-effects]` disables. */
export function useAnimeMotion(): AnimeMotionLevel {
  const decorations = useAppStore((s) => s.settings?.animeDecorations !== false)
  const reduceEffects = useAppStore((s) => s.settings?.reduceVisualEffects === true)
  const level = useAppStore((s) =>
    normalizeAnimeMotionLevel(s.settings?.animeMotion ?? DEFAULT_ANIME_MOTION_LEVEL)
  )
  const reduced = usePrefersReducedMotion()
  const reducedTransparency = useMediaQuery(REDUCED_TRANSPARENCY_QUERY)
  return !decorations || reduced || reduceEffects || reducedTransparency ? 'off' : level
}

/**
 * Whether the drifting petals/stars layer may run: lively motion plus its own toggle, and never under Reduce visual
 * effects or the OS reduced-transparency preference (the switch for remote desktops and GPU-less machines).
 */
export function useAnimeAmbient(): boolean {
  const level = useAnimeMotion()
  const ambient = useAppStore((s) => s.settings?.animeAmbient !== false)
  const reduceEffects = useAppStore((s) => s.settings?.reduceVisualEffects === true)
  const reducedTransparency = useMediaQuery(REDUCED_TRANSPARENCY_QUERY)
  return level === 'lively' && ambient && !reduceEffects && !reducedTransparency
}
