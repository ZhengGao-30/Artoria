import { useRef } from 'react'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'

/** Props that replay a short crossfade on the panel column whenever the shown panel changes,
 *  without remounting it (panels stay mounted on purpose). Alternating animation names restart it. */
export function useRightSidebarPanelFade(panel: string): {
  'data-anime-motion': string
  'data-panel-fade': string | undefined
} {
  const level = useAnimeMotion()
  const last = useRef({ panel, parity: 0, changed: false })
  if (last.current.panel !== panel) {
    last.current = { panel, parity: last.current.parity ^ 1, changed: true }
  }
  return {
    'data-anime-motion': level,
    'data-panel-fade': last.current.changed ? String(last.current.parity) : undefined
  }
}
