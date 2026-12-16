import { useEffect, type RefObject } from 'react'

/** Nudges an element a few px against the pointer over its parent panel (Magnet-style depth).
 *  One transform write per animation frame while the pointer moves; nothing runs at rest. */
export function useAnimeParallax(
  target: RefObject<HTMLElement | null>,
  enabled: boolean,
  { x = 10, y = 6 }: { x?: number; y?: number } = {}
): void {
  useEffect(() => {
    const element = target.current
    const panel = element?.parentElement?.parentElement
    if (!enabled || !element || !panel) {
      return
    }
    let frame = 0
    let pointer: { clientX: number; clientY: number } | null = null
    const apply = (): void => {
      frame = 0
      if (!pointer) {
        element.style.transform = ''
        return
      }
      const box = panel.getBoundingClientRect()
      const dx = Math.max(-1, Math.min(1, ((pointer.clientX - box.left) / box.width) * 2 - 1))
      const dy = Math.max(-1, Math.min(1, ((pointer.clientY - box.top) / box.height) * 2 - 1))
      element.style.transform = `translate3d(${(-dx * x).toFixed(1)}px, ${(-dy * y).toFixed(1)}px, 0)`
    }
    const schedule = (): void => {
      if (!frame) {
        frame = requestAnimationFrame(apply)
      }
    }
    const move = (event: PointerEvent): void => {
      pointer = event
      schedule()
    }
    const leave = (): void => {
      pointer = null
      schedule()
    }
    panel.addEventListener('pointermove', move, { passive: true })
    panel.addEventListener('pointerleave', leave)
    return () => {
      panel.removeEventListener('pointermove', move)
      panel.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(frame)
      element.style.transform = ''
    }
  }, [enabled, target, x, y])
}
