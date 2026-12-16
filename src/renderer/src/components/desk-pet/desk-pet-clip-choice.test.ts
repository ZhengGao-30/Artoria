import { describe, expect, it } from 'vitest'
import {
  deskPetStepThinking,
  registerPoke,
  resolveDeskPetClip,
  type DeskPetClipCues
} from './desk-pet-clip-choice'
import {
  DESK_PET_CHARACTER_HEIGHT,
  DESK_PET_CLIP_FRAME,
  DESK_PET_HEIGHT,
  DESK_PET_POSTER_FRAME,
  DESK_PET_WIDTH
} from './desk-pet-frame'

const quiet: DeskPetClipCues = {
  dragging: false,
  poke: null,
  mood: 'idle',
  happyPlayed: false,
  waiting: false,
  workingCount: 0,
  thinking: false,
  idleClip: 'idle-breathe'
}

describe('resolveDeskPetClip', () => {
  it('idles on the rotation clip when nothing is going on', () => {
    expect(resolveDeskPetClip(quiet)).toBe('idle-breathe')
    expect(resolveDeskPetClip({ ...quiet, idleClip: 'idle-stretch' })).toBe('idle-stretch')
  })

  it('follows the priority order from drag down to sleep', () => {
    const busy: DeskPetClipCues = {
      ...quiet,
      dragging: true,
      poke: 'wave',
      mood: 'oops',
      waiting: true,
      workingCount: 3
    }
    expect(resolveDeskPetClip(busy)).toBe('drag-dangle')
    expect(resolveDeskPetClip({ ...busy, dragging: false })).toBe('click-wave')
    expect(resolveDeskPetClip({ ...busy, dragging: false, poke: 'pout' })).toBe('click-pout')
    expect(resolveDeskPetClip({ ...busy, dragging: false, poke: null })).toBe('state-oops')
    const settled = { ...busy, dragging: false, poke: null, mood: 'working' as const }
    expect(resolveDeskPetClip(settled)).toBe('state-waiting')
    expect(resolveDeskPetClip({ ...settled, waiting: false })).toBe('state-conducting')
    expect(resolveDeskPetClip({ ...settled, waiting: false, workingCount: 1 })).toBe(
      'state-working'
    )
    expect(resolveDeskPetClip({ ...quiet, mood: 'sleepy' })).toBe('sleep-loop')
  })

  it('cheers once per happy flash, then falls back to the team state', () => {
    const happy: DeskPetClipCues = { ...quiet, mood: 'happy', workingCount: 1 }
    expect(resolveDeskPetClip(happy)).toBe('state-happy')
    expect(resolveDeskPetClip({ ...happy, happyPlayed: true })).toBe('state-working')
    expect(resolveDeskPetClip({ ...happy, happyPlayed: true, workingCount: 0 })).toBe(
      'idle-breathe'
    )
  })

  it('keeps the oops clip for the whole worry (it holds its last frame)', () => {
    expect(resolveDeskPetClip({ ...quiet, mood: 'oops', happyPlayed: true })).toBe('state-oops')
  })

  it('conducts for two or more working agents and thinks for one planning agent', () => {
    expect(resolveDeskPetClip({ ...quiet, mood: 'working', workingCount: 2 })).toBe(
      'state-conducting'
    )
    expect(resolveDeskPetClip({ ...quiet, mood: 'working', workingCount: 2, thinking: true })).toBe(
      'state-conducting'
    )
    expect(resolveDeskPetClip({ ...quiet, mood: 'working', workingCount: 1, thinking: true })).toBe(
      'state-thinking'
    )
  })
})

describe('registerPoke', () => {
  it('pouts on the fourth poke inside 1.8 s and starts the count over', () => {
    let times: number[] = []
    const results: boolean[] = []
    for (const now of [0, 300, 600, 900]) {
      const next = registerPoke(times, now)
      times = next.times
      results.push(next.pout)
    }
    expect(results).toEqual([false, false, false, true])
    expect(times).toEqual([])
  })

  it('forgets pokes older than the window', () => {
    const first = registerPoke([0, 500, 1000], 2000)
    expect(first.pout).toBe(false)
    expect(first.times).toEqual([500, 1000, 2000])
    expect(registerPoke(first.times, 2100).pout).toBe(true)
  })
})

describe('deskPetStepThinking', () => {
  it('reads an unreported step or a planning step as thinking', () => {
    expect(deskPetStepThinking(null)).toBe(true)
    expect(deskPetStepThinking('Plan the migration')).toBe(true)
    expect(deskPetStepThinking('Researching diffusion distillation')).toBe(true)
    expect(deskPetStepThinking('分析一下这个崩溃')).toBe(true)
  })

  it('reads hands-on steps as working', () => {
    expect(deskPetStepThinking('Fix the shader cache')).toBe(false)
    expect(deskPetStepThinking('Edit DutyDeskPanel.tsx')).toBe(false)
    expect(deskPetStepThinking('Explanation of the airplane')).toBe(false)
  })
})

describe('desk pet framing', () => {
  it('keeps the hitbox compact', () => {
    expect(DESK_PET_HEIGHT).toBe(140)
    expect(DESK_PET_WIDTH).toBe(114)
    expect(DESK_PET_CHARACTER_HEIGHT).toBe(132)
  })

  it('scales a 640x360 clip so her 261px figure is 132px tall with her soles on the box edge', () => {
    expect(DESK_PET_CLIP_FRAME.height).toBeCloseTo(132 / 0.725, 0)
    expect(DESK_PET_CLIP_FRAME.width).toBeCloseTo((DESK_PET_CLIP_FRAME.height * 640) / 360, 1)
    expect(DESK_PET_CLIP_FRAME.bottom).toBeCloseTo(-(33 / 360) * DESK_PET_CLIP_FRAME.height, 1)
    // Her centre (x=322 of 640) lands on the box centre.
    expect(-DESK_PET_CLIP_FRAME.marginLeft / DESK_PET_CLIP_FRAME.width).toBeCloseTo(322 / 640, 3)
    // Feet line: the frame's bottom edge sits 33 canvas px below the box's bottom.
    const feetFromFrameBottom = (33 / 360) * DESK_PET_CLIP_FRAME.height
    expect(DESK_PET_CLIP_FRAME.bottom + feetFromFrameBottom).toBeCloseTo(0, 1)
  })

  it('draws the still at the same height, so a fallback never changes her size', () => {
    const scale = DESK_PET_POSTER_FRAME.height / 320
    expect((306 - 35) * scale).toBeCloseTo(DESK_PET_CHARACTER_HEIGHT, 1)
    expect(DESK_PET_POSTER_FRAME.bottom + 14 * scale).toBeCloseTo(0, 1)
  })
})
