import { useEffect, type RefObject } from 'react'

const TILT_X_DEG = 5.5
const TILT_Y_DEG = 6.5
const SHIFT_X_PX = 6
const SHIFT_Y_PX = 4
const TILT_PROPERTIES = ['--dome-rx', '--dome-ry', '--dome-px', '--dome-py'] as const
const SPOTLIGHT_PROPERTIES = ['--dome-mx', '--dome-my'] as const

function fraction(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** 3D pointer parallax for a dome window: the pointer's place over the dome becomes a gentle tilt
 *  (--dome-rx/--dome-ry), a depth shift (--dome-px/--dome-py) that anime-dome.css splits between
 *  the stars and the portrait, and the centre of the glass spotlight (--dome-mx/--dome-my, 0%..100%).
 *  One write per animation frame while the pointer moves, none at rest; leaving clears the tilt so the
 *  CSS transition eases the dome back, and the spotlight fades out where the pointer left. */
export function useDomeParallax(target: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const dome = target.current
    if (!enabled || !dome) {
      return
    }
    let frame = 0
    let pointer: { x: number; y: number } | null = null
    const clear = (properties: readonly string[]): void => {
      for (const property of properties) {
        dome.style.removeProperty(property)
      }
    }
    const apply = (): void => {
      frame = 0
      const box = dome.getBoundingClientRect()
      if (!pointer || box.width === 0 || box.height === 0) {
        clear(TILT_PROPERTIES)
        return
      }
      const fx = fraction((pointer.x - box.left) / box.width)
      const fy = fraction((pointer.y - box.top) / box.height)
      const nx = fx * 2 - 1
      const ny = fy * 2 - 1
      dome.style.setProperty('--dome-rx', `${(-ny * TILT_X_DEG).toFixed(2)}deg`)
      dome.style.setProperty('--dome-ry', `${(nx * TILT_Y_DEG).toFixed(2)}deg`)
      dome.style.setProperty('--dome-px', `${(nx * SHIFT_X_PX).toFixed(2)}px`)
      dome.style.setProperty('--dome-py', `${(ny * SHIFT_Y_PX).toFixed(2)}px`)
      dome.style.setProperty('--dome-mx', `${(fx * 100).toFixed(1)}%`)
      dome.style.setProperty('--dome-my', `${(fy * 100).toFixed(1)}%`)
    }
    const schedule = (): void => {
      if (!frame) {
        frame = requestAnimationFrame(apply)
      }
    }
    const move = (event: PointerEvent): void => {
      pointer = { x: event.clientX, y: event.clientY }
      schedule()
    }
    const leave = (): void => {
      pointer = null
      schedule()
    }
    dome.addEventListener('pointermove', move, { passive: true })
    dome.addEventListener('pointerleave', leave)
    return () => {
      dome.removeEventListener('pointermove', move)
      dome.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(frame)
      clear(TILT_PROPERTIES)
      clear(SPOTLIGHT_PROPERTIES)
    }
  }, [enabled, target])
}
