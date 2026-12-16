import { useEffect, useState } from 'react'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'

const MIN_GAP_MS = 30_000
const TILT_MS = 900

let lastTiltAt = 0

/**
 * The title-bar logo's occasional tilt at lively motion: a one-shot when the user comes back to the window (focus),
 * at most every 30s. Event-driven, so an idle or hidden window runs no timer and no animation.
 */
export function useTitlebarLogoTilt(): boolean {
  const lively = useAnimeMotion() === 'lively'
  const [tilting, setTilting] = useState(false)
  useEffect(() => {
    if (!lively) {
      setTilting(false)
      return
    }
    let clear: number | undefined
    const onFocus = (): void => {
      const now = Date.now()
      if (document.hidden || now - lastTiltAt < MIN_GAP_MS) {
        return
      }
      lastTiltAt = now
      setTilting(true)
      window.clearTimeout(clear)
      clear = window.setTimeout(() => setTilting(false), TILT_MS)
    }
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.clearTimeout(clear)
    }
  }, [lively])
  return tilting
}
