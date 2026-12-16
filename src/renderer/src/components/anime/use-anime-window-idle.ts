import { useSyncExternalStore } from 'react'
import { onWindowActiveChange, readWindowActive } from '@/lib/window-activity/use-window-active'

const neverIdle = (): boolean => false
const subscribeToNothing = (): (() => void) => () => {}
const readIdle = (): boolean => readWindowActive() === false

/** True while main reports this window unfocused, hidden or minimized, so the anime idle loops can
 *  pause (they would otherwise tick the compositor every vsync for hours). Shells without main's
 *  report never count as idle. */
export function useAnimeWindowIdle(enabled: boolean): boolean {
  return useSyncExternalStore(
    enabled ? onWindowActiveChange : subscribeToNothing,
    enabled ? readIdle : neverIdle,
    neverIdle
  )
}
