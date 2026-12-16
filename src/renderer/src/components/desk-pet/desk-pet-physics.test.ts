import { describe, expect, it } from 'vitest'
import type { DeskPetClipId } from '@/assets/anime/anime-pet-clips'
import {
  DESK_PET_GENTLE_DROP_SPEED,
  DRAG_TILT_MAX_DEG,
  dragTiltTarget,
  easeTiltDeg,
  landingSquash,
  pickNextIdleClip,
  squashScale
} from './desk-pet-physics'

/** A fixed roll, so each pick is deterministic. */
const roll = (value: number) => (): number => value

describe('squashScale', () => {
  it('starts and settles at rest', () => {
    expect(squashScale(0)).toBe(1)
    expect(squashScale(1)).toBeCloseTo(1, 10)
  })

  it('bottoms out at the minimum squash at 45%, continuously from both sides', () => {
    expect(squashScale(0.45)).toBeCloseTo(0.62, 10)
    expect(squashScale(0.45 - 1e-9)).toBeCloseTo(0.62, 6)
    expect(squashScale(0.45, 0.8)).toBeCloseTo(0.8, 10)
  })

  it('eases into the squash quadratically', () => {
    // Halfway through the squash phase: 1 - 0.38 * 0.25.
    expect(squashScale(0.225)).toBeCloseTo(1 - 0.38 * 0.25, 10)
    expect(squashScale(0.1)).toBeGreaterThan(squashScale(0.2))
    expect(squashScale(0.2)).toBeGreaterThan(squashScale(0.4))
  })

  it('overshoots past rest on the rebound, never beyond 1.12', () => {
    const rebound = Array.from({ length: 101 }, (_, index) => squashScale(0.45 + (index / 100) * 0.55))
    const peak = Math.max(...rebound)
    expect(peak).toBeGreaterThan(1)
    expect(peak).toBeLessThanOrEqual(1.12)
    // Even a very shallow minimum (an extreme overshoot) is capped.
    for (let index = 0; index <= 100; index += 1) {
      expect(squashScale(index / 100, -2)).toBeLessThanOrEqual(1.12)
    }
  })

  it('clamps u outside [0, 1] and treats a non-finite u as finished', () => {
    expect(squashScale(-0.5)).toBe(1)
    expect(squashScale(3)).toBeCloseTo(1, 10)
    expect(squashScale(Number.NaN)).toBeCloseTo(1, 10)
  })
})

describe('landingSquash', () => {
  it('maps 300–1500 px/s onto 0.82–0.62', () => {
    expect(landingSquash(300)).toBeCloseTo(0.82, 10)
    expect(landingSquash(1500)).toBeCloseTo(0.62, 10)
    expect(landingSquash(900)).toBeCloseTo(0.72, 10)
  })

  it('clamps slower and faster drops', () => {
    expect(landingSquash(0)).toBeCloseTo(0.82, 10)
    expect(landingSquash(5000)).toBeCloseTo(0.62, 10)
    expect(landingSquash(-1500)).toBeCloseTo(0.62, 10)
  })

  it('lands a plain drop at about 0.70', () => {
    expect(landingSquash()).toBeCloseTo(0.7, 2)
    expect(landingSquash(DESK_PET_GENTLE_DROP_SPEED)).toBeCloseTo(0.7, 2)
    expect(landingSquash(Number.NaN)).toBeCloseTo(0.7, 2)
  })

  it('squashes deeper the harder she lands', () => {
    expect(landingSquash(400)).toBeGreaterThan(landingSquash(800))
    expect(landingSquash(800)).toBeGreaterThan(landingSquash(1200))
  })
})

describe('dragTiltTarget', () => {
  it('is upright at rest and leans with the drag direction', () => {
    expect(dragTiltTarget(0)).toBe(0)
    expect(dragTiltTarget(400)).toBeGreaterThan(0)
    expect(dragTiltTarget(-400)).toBeLessThan(0)
    expect(dragTiltTarget(-650)).toBeCloseTo(-dragTiltTarget(650), 10)
  })

  it('grows smoothly with speed and saturates inside ±14°', () => {
    expect(dragTiltTarget(200)).toBeLessThan(dragTiltTarget(600))
    expect(dragTiltTarget(600)).toBeLessThan(dragTiltTarget(1200))
    expect(DRAG_TILT_MAX_DEG).toBe(14)
    expect(dragTiltTarget(1e6)).toBeLessThanOrEqual(14)
    expect(dragTiltTarget(1e6)).toBeCloseTo(14, 6)
    expect(dragTiltTarget(-1e6)).toBeCloseTo(-14, 6)
  })

  it('ignores non-finite velocities', () => {
    expect(dragTiltTarget(Number.NaN)).toBe(0)
    expect(dragTiltTarget(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('easeTiltDeg', () => {
  it('moves exponentially toward the target at 18 Hz', () => {
    const dt = 1 / 60
    expect(easeTiltDeg(10, 0, dt)).toBeCloseTo(10 * Math.exp(-18 * dt), 10)
    expect(easeTiltDeg(0, 10, dt)).toBeCloseTo(10 * (1 - Math.exp(-18 * dt)), 10)
  })

  it('snaps onto the target once within 0.05°', () => {
    expect(easeTiltDeg(0.04, 0, 1 / 60)).toBe(0)
    expect(easeTiltDeg(5.03, 5, 0)).toBe(5)
  })

  it('holds still for a zero or negative frame', () => {
    expect(easeTiltDeg(8, 0, 0)).toBe(8)
    expect(easeTiltDeg(8, 0, -1)).toBe(8)
  })

  it('settles to exactly zero within half a second of frames', () => {
    let tilt = 14
    for (let frame = 0; frame < 30; frame += 1) {
      tilt = easeTiltDeg(tilt, 0, 1 / 60)
    }
    expect(tilt).toBe(0)
  })
})

describe('pickNextIdleClip', () => {
  it('weights breathe ~50%, look ~28%, stretch ~22% after a breath', () => {
    expect(pickNextIdleClip('idle-breathe', roll(0))).toBe('idle-breathe')
    expect(pickNextIdleClip('idle-breathe', roll(0.49))).toBe('idle-breathe')
    expect(pickNextIdleClip('idle-breathe', roll(0.51))).toBe('idle-look')
    expect(pickNextIdleClip('idle-breathe', roll(0.77))).toBe('idle-look')
    expect(pickNextIdleClip('idle-breathe', roll(0.79))).toBe('idle-stretch')
    expect(pickNextIdleClip('idle-breathe', roll(0.999))).toBe('idle-stretch')
  })

  it('never plays a look or a stretch twice in a row', () => {
    for (let index = 0; index < 100; index += 1) {
      const value = index / 100
      expect(pickNextIdleClip('idle-look', roll(value))).not.toBe('idle-look')
      expect(pickNextIdleClip('idle-stretch', roll(value))).not.toBe('idle-stretch')
    }
  })

  it('renormalises the remaining weights after a look or a stretch', () => {
    // After a look: breathe 0.5 / 0.72, stretch 0.22 / 0.72.
    expect(pickNextIdleClip('idle-look', roll(0.69))).toBe('idle-breathe')
    expect(pickNextIdleClip('idle-look', roll(0.7))).toBe('idle-stretch')
    // After a stretch: breathe 0.5 / 0.78, look 0.28 / 0.78.
    expect(pickNextIdleClip('idle-stretch', roll(0.64))).toBe('idle-breathe')
    expect(pickNextIdleClip('idle-stretch', roll(0.65))).toBe('idle-look')
  })

  it('draws from the whole pool after a non-idle clip and survives out-of-range rolls', () => {
    const from: DeskPetClipId = 'state-working'
    expect(pickNextIdleClip(from, roll(0.6))).toBe('idle-look')
    expect(pickNextIdleClip(from, roll(0.9))).toBe('idle-stretch')
    expect(pickNextIdleClip(from, roll(-1))).toBe('idle-breathe')
    expect(pickNextIdleClip(from, roll(2))).toBe('idle-stretch')
  })

  it('stays close to the target mix over a sweep of rolls', () => {
    const counts: Record<string, number> = { 'idle-breathe': 0, 'idle-look': 0, 'idle-stretch': 0 }
    for (let index = 0; index < 1000; index += 1) {
      counts[pickNextIdleClip('idle-breathe', roll((index + 0.5) / 1000))]! += 1
    }
    expect(counts['idle-breathe']).toBe(500)
    expect(counts['idle-look']).toBe(280)
    expect(counts['idle-stretch']).toBe(220)
  })
})
