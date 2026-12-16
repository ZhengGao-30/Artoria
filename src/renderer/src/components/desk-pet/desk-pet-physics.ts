import type { DeskPetClipId } from '@/assets/anime/anime-pet-clips'

// Pure motion math for the desk pet (after dsh-pet): no DOM, no clocks, so every curve is testable.

/** The squash bottoms out at this fraction of the bounce, then rebounds. */
const SQUASH_SPLIT = 0.45
const SQUASH_OVERSHOOT_MAX = 1.12
const BACK_C1 = 1.70158

/** A drop this slow lands softly; this fast lands with the deepest squash. */
const LANDING_SLOW_PX_S = 300
const LANDING_FAST_PX_S = 1500
const LANDING_SOFT = 0.82
const LANDING_DEEP = 0.62
/** A plain drop with no throw squashes to about 0.70. */
export const DESK_PET_GENTLE_DROP_SPEED = 1020

export const DRAG_TILT_MAX_DEG = 14
/** Drag speed (px/s) at which the tilt reaches ~76% of its maximum (tanh(1)). */
const DRAG_TILT_SPEED = 900
const TILT_RECOVER_HZ = 18
const TILT_SNAP_DEG = 0.05

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function easeOutBack(t: number): number {
  const c3 = BACK_C1 + 1
  return 1 + c3 * (t - 1) ** 3 + BACK_C1 * (t - 1) ** 2
}

/** Vertical scale over a landing bounce, `u` from 0 to 1: an ease-in squash down to `minSquash`
 *  until 45%, then an easeOutBack rebound that overshoots a little (never past 1.12) and settles at 1. */
export function squashScale(u: number, minSquash = LANDING_DEEP): number {
  const t = Number.isFinite(u) ? clamp(u, 0, 1) : 1
  if (t < SQUASH_SPLIT) {
    const k = t / SQUASH_SPLIT
    return 1 - (1 - minSquash) * k * k
  }
  const k = (t - SQUASH_SPLIT) / (1 - SQUASH_SPLIT)
  return Math.min(SQUASH_OVERSHOOT_MAX, minSquash + (1 - minSquash) * easeOutBack(k))
}

/** The deepest squash for a drop at `impactSpeed` px/s: 300 → 0.82, 1500 → 0.62, clamped between. */
export function landingSquash(impactSpeed: number = DESK_PET_GENTLE_DROP_SPEED): number {
  const speed = Number.isFinite(impactSpeed) ? Math.abs(impactSpeed) : DESK_PET_GENTLE_DROP_SPEED
  const k = clamp((speed - LANDING_SLOW_PX_S) / (LANDING_FAST_PX_S - LANDING_SLOW_PX_S), 0, 1)
  return LANDING_SOFT + (LANDING_DEEP - LANDING_SOFT) * k
}

/** The lean (degrees) for a horizontal drag velocity: smooth, odd, saturating at ±14°. */
export function dragTiltTarget(vxPxPerSec: number): number {
  if (!Number.isFinite(vxPxPerSec)) {
    return 0
  }
  return DRAG_TILT_MAX_DEG * Math.tanh(vxPxPerSec / DRAG_TILT_SPEED)
}

/** One frame of exponential tilt recovery toward `target`, snapping onto it once within 0.05°. */
export function easeTiltDeg(current: number, target: number, dtSec: number): number {
  const dt = Number.isFinite(dtSec) ? Math.max(0, dtSec) : 0
  const next = current + (target - current) * (1 - Math.exp(-dt * TILT_RECOVER_HZ))
  return Math.abs(next - target) < TILT_SNAP_DEG ? target : next
}

const IDLE_WEIGHTS = [
  ['idle-breathe', 0.5],
  ['idle-look', 0.28],
  ['idle-stretch', 0.22]
] as const satisfies readonly (readonly [DeskPetClipId, number])[]

/** The next quiet-time clip: breathe ~50%, look ~28%, stretch ~22%. A look or a stretch never plays
 *  twice in a row (breathing may). */
export function pickNextIdleClip(
  current: DeskPetClipId,
  random: () => number = Math.random
): DeskPetClipId {
  const pool = IDLE_WEIGHTS.filter(([id]) => id === 'idle-breathe' || id !== current)
  const total = pool.reduce((sum, [, weight]) => sum + weight, 0)
  let roll = clamp(random(), 0, 1) * total
  for (const [id, weight] of pool) {
    roll -= weight
    if (roll < 0) {
      return id
    }
  }
  return pool.at(-1)?.[0] ?? 'idle-breathe'
}
