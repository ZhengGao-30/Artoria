import type { DeskPetClipId } from '@/assets/anime/anime-pet-clips'
import type { DeskPetMood } from '@/assets/anime/anime-pet-sprites'

export type DeskPetPoke = 'wave' | 'pout'

/** Everything the pet's clip depends on, most urgent first in `resolveDeskPetClip`. */
export type DeskPetClipCues = {
  dragging: boolean
  poke: DeskPetPoke | null
  mood: DeskPetMood
  /** The cheer for this happy flash already played out. */
  happyPlayed: boolean
  waiting: boolean
  workingCount: number
  thinking: boolean
  /** The quiet-time rotation's current clip. */
  idleClip: DeskPetClipId
}

/** The clip to show: drag, then a poke reaction, then the team's state, then quiet-time idling. */
export function resolveDeskPetClip(cues: DeskPetClipCues): DeskPetClipId {
  if (cues.dragging) {
    return 'drag-dangle'
  }
  if (cues.poke) {
    return cues.poke === 'pout' ? 'click-pout' : 'click-wave'
  }
  if (cues.mood === 'oops') {
    // Played once, then held on its last frame while the worry lasts.
    return 'state-oops'
  }
  if (cues.mood === 'happy' && !cues.happyPlayed) {
    return 'state-happy'
  }
  if (cues.waiting) {
    return 'state-waiting'
  }
  if (cues.workingCount >= 2) {
    return 'state-conducting'
  }
  if (cues.workingCount === 1) {
    return cues.thinking ? 'state-thinking' : 'state-working'
  }
  if (cues.mood === 'sleepy') {
    return 'sleep-loop'
  }
  return cues.idleClip
}

export const POKE_WINDOW_MS = 1800
export const POKE_POUT_COUNT = 4

/** Records a poke at `now`; the fourth inside 1.8 s pouts and starts the count over. */
export function registerPoke(
  times: readonly number[],
  now: number
): { times: number[]; pout: boolean } {
  const recent = [...times.filter((time) => now - time < POKE_WINDOW_MS), now]
  return recent.length >= POKE_POUT_COUNT ? { times: [], pout: true } : { times: recent, pout: false }
}

const THINKING_STEP =
  /\b(?:think|plan|research|investigat|analy[sz]|explor|review|survey)\w*|思考|规划|计划|分析|调研|研究|审查/i

/** A working agent still thinking: it has not reported a step yet, or its step reads as planning. */
export function deskPetStepThinking(step: string | null): boolean {
  return step === null || THINKING_STEP.test(step)
}
