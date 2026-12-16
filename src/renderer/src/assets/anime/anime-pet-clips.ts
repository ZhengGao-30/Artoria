import type { DeskPetMood } from './anime-pet-sprites'

/** Artoria's desk-pet clips: 640x360 transparent VP9 at 24fps, her feet on y=327, centred on x=322. */
export const DESK_PET_CLIP_IDS = [
  'idle-breathe',
  'idle-look',
  'idle-stretch',
  'state-thinking',
  'state-working',
  'state-conducting',
  'state-waiting',
  'state-happy',
  'state-oops',
  'click-wave',
  'click-pout',
  'drag-dangle',
  'sleep-loop'
] as const

export type DeskPetClipId = (typeof DESK_PET_CLIP_IDS)[number]

/** `loop` clips hold a state; the rest play once and report their end. `posterMood` is the still
 *  that stands in when the clip cannot play. */
export type DeskPetClipMeta = { loop: boolean; posterMood: DeskPetMood }

export const DESK_PET_CLIPS: Record<DeskPetClipId, DeskPetClipMeta> = {
  'idle-breathe': { loop: true, posterMood: 'idle' },
  'idle-look': { loop: false, posterMood: 'idle' },
  'idle-stretch': { loop: false, posterMood: 'idle' },
  'state-thinking': { loop: true, posterMood: 'working' },
  'state-working': { loop: true, posterMood: 'working' },
  'state-conducting': { loop: true, posterMood: 'working' },
  'state-waiting': { loop: true, posterMood: 'idle' },
  'state-happy': { loop: false, posterMood: 'happy' },
  'state-oops': { loop: false, posterMood: 'oops' },
  'click-wave': { loop: false, posterMood: 'happy' },
  'click-pout': { loop: false, posterMood: 'oops' },
  'drag-dangle': { loop: true, posterMood: 'idle' },
  'sleep-loop': { loop: true, posterMood: 'sleepy' }
}

/** The quiet-time rotation; idle-breathe is the resting loop the others return to. */
export const DESK_PET_IDLE_POOL = [
  'idle-breathe',
  'idle-look',
  'idle-stretch'
] as const satisfies readonly DeskPetClipId[]

const FILES = import.meta.glob<string>('./pet/clips/*.webm', {
  eager: true,
  query: '?url',
  import: 'default'
})

/** The clip's URL, or undefined when its file is missing (the pet then shows the still). */
export function deskPetClipUrl(id: DeskPetClipId): string | undefined {
  return FILES[`./pet/clips/${id}.webm`]
}
