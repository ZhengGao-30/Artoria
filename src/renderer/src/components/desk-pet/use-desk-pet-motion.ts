import { useCallback, useEffect, useRef, type RefObject } from 'react'
import {
  DESK_PET_GENTLE_DROP_SPEED,
  dragTiltTarget,
  easeTiltDeg,
  landingSquash,
  squashScale
} from './desk-pet-physics'

const BOUNCE_MS = 240
const MAX_FRAME_S = 1 / 30
/** Drag velocity smoothing (time constant, s), and its decay once the pointer rests. */
const VELOCITY_SMOOTH_S = 0.06
const VELOCITY_REST_AFTER_MS = 48
const VELOCITY_REST_HZ = 12
const SETTLED_DEG = 0.05

type Sample = { x: number; y: number; t: number }

/** Drag lean and landing bounce, written straight to two wrapper elements' transforms on animation
 *  frames (no React state per frame). The loop runs only while something moves. */
function createDeskPetMotion(
  tiltElement: () => HTMLElement | null,
  squashElement: () => HTMLElement | null
): { move: (x: number, y: number, t: number) => void; release: () => void; stop: () => void } {
  let frame = 0
  let last = 0
  let tilt = 0
  let vx = 0
  let vy = 0
  let sample: Sample | null = null
  let bounceStart = -1
  let bounceMin = 1

  const paint = (sy: number): void => {
    const lean = tiltElement()
    if (lean) {
      lean.style.transform = tilt === 0 ? '' : `rotate(${tilt.toFixed(2)}deg)`
    }
    // Scaled from the feet, narrowing as she stretches, so her soles stay on the ground.
    const squash = squashElement()
    if (squash) {
      squash.style.transform =
        sy === 1 ? '' : `scale(${(1 / Math.sqrt(sy)).toFixed(4)}, ${sy.toFixed(4)})`
    }
  }

  const tick = (now: number): void => {
    const dt = Math.min(MAX_FRAME_S, Math.max(0, (now - last) / 1000))
    last = now
    if (sample && now - sample.t > VELOCITY_REST_AFTER_MS) {
      const rest = Math.exp(-dt * VELOCITY_REST_HZ)
      vx *= rest
      vy *= rest
    }
    const target = sample ? dragTiltTarget(vx) : 0
    tilt = easeTiltDeg(tilt, target, dt)
    let sy = 1
    if (bounceStart >= 0) {
      const u = (now - bounceStart) / BOUNCE_MS
      if (u >= 1) {
        bounceStart = -1
      } else {
        sy = squashScale(u, bounceMin)
      }
    }
    const settled =
      Math.abs(tilt) < SETTLED_DEG && Math.abs(target) < SETTLED_DEG && bounceStart < 0
    if (settled) {
      tilt = 0
      vx = 0
      vy = 0
    }
    paint(sy)
    frame = settled ? 0 : requestAnimationFrame(tick)
  }

  const wake = (): void => {
    if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }

  return {
    move(x, y, t) {
      if (sample) {
        const dt = (t - sample.t) / 1000
        if (dt <= 0) {
          return
        }
        const k = 1 - Math.exp(-dt / VELOCITY_SMOOTH_S)
        vx += ((x - sample.x) / dt - vx) * k
        vy += ((y - sample.y) / dt - vy) * k
      }
      sample = { x, y, t }
      wake()
    },
    release() {
      // A plain drop still lands with a gentle squash; a fling lands deeper.
      bounceMin = landingSquash(Math.max(DESK_PET_GENTLE_DROP_SPEED, Math.hypot(vx, vy)))
      bounceStart = performance.now()
      sample = null
      vx = 0
      vy = 0
      wake()
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      tilt = 0
      sample = null
      bounceStart = -1
      paint(1)
    }
  }
}

/** The pet's drag physics: `dragMove` per pointer move leans her up to ±14° with the drag's speed,
 *  `drop` plays the 240 ms landing bounce. Inert while `enabled` is false (motion off). */
export function useDeskPetMotion(enabled: boolean): {
  tiltRef: RefObject<HTMLSpanElement | null>
  squashRef: RefObject<HTMLSpanElement | null>
  dragMove: (clientX: number, clientY: number, timeStamp: number) => void
  drop: () => void
} {
  const tiltRef = useRef<HTMLSpanElement | null>(null)
  const squashRef = useRef<HTMLSpanElement | null>(null)
  const engine = useRef<ReturnType<typeof createDeskPetMotion> | null>(null)

  useEffect(() => {
    if (!enabled) {
      return
    }
    // Elements are looked up per frame: she remounts when she moves between the dock and the window.
    const motion = createDeskPetMotion(
      () => tiltRef.current,
      () => squashRef.current
    )
    engine.current = motion
    return () => {
      motion.stop()
      engine.current = null
    }
  }, [enabled])

  const dragMove = useCallback((clientX: number, clientY: number, timeStamp: number): void => {
    engine.current?.move(clientX, clientY, timeStamp)
  }, [])
  const drop = useCallback((): void => engine.current?.release(), [])
  return { tiltRef, squashRef, dragMove, drop }
}
