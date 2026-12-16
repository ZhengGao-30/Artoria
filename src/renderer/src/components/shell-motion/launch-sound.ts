import prerollUrl from '@/assets/brand/launch/sfx/preroll.ogg'
import cutUrl from '@/assets/brand/launch/sfx/cut.ogg'
import buildUrl from '@/assets/brand/launch/sfx/build.ogg'
import glintUrl from '@/assets/brand/launch/sfx/glint.ogg'
import exitUrl from '@/assets/brand/launch/sfx/exit.ogg'

export type LaunchCue = 'preroll' | 'cut' | 'build' | 'glint' | 'exit'

const CUE_URLS: Record<LaunchCue, string> = {
  preroll: prerollUrl,
  cut: cutUrl,
  build: buildUrl,
  glint: glintUrl,
  exit: exitUrl
}

// Stems are mastered against each other; this only sets the overall level (mix ≈ -20 LUFS at 1).
const MASTER_GAIN = 0.85
// A cue whose buffer decodes late still starts, joined mid-way, if it is this fresh.
const LATE_JOIN_S = 0.6

export type LaunchSound = {
  play: (cue: LaunchCue) => void
  /** Ducks whatever is still ringing, plays the exit whoosh, then releases the audio context. */
  finish: () => void
  /** Stops at once (unmount). */
  dispose: () => void
}

// Ringing cues duck this fast when the splash leaves; the exit stem then plays out.
const DUCK_S = 0.25
const EXIT_TAIL_MS = 900

/** Dev-only trace of cues, so hidden test windows (which never play audio) can check the timing. */
function trace(cue: LaunchCue, audible: boolean): void {
  if (!import.meta.env.DEV) {
    return
  }
  const target = window as Window & {
    __artoriaLaunchCues?: { cue: string; at: number; audible: boolean }[]
  }
  target.__artoriaLaunchCues ??= []
  target.__artoriaLaunchCues.push({ cue, at: Math.round(performance.now()), audible })
}

/**
 * Launch cues through Web Audio. Silent (cues are traced only) when the window is not focused, as in
 * background and test launches, and every failure is swallowed: a splash never waits on sound.
 */
export function createLaunchSound(): LaunchSound {
  let context: AudioContext | null = null
  let master: GainNode | null = null
  const buffers = new Map<LaunchCue, AudioBuffer>()
  const waiting = new Map<LaunchCue, number>()
  const ringing = new Set<GainNode>()
  try {
    context = new AudioContext({ latencyHint: 'interactive' })
    master = context.createGain()
    master.gain.value = MASTER_GAIN
    master.connect(context.destination)
  } catch {
    context = null
  }

  const start = (buffer: AudioBuffer, offset: number): void => {
    if (!context || !master || offset >= buffer.duration) {
      return
    }
    const gain = context.createGain()
    gain.connect(master)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(gain)
    ringing.add(gain)
    source.onended = () => {
      ringing.delete(gain)
      gain.disconnect()
    }
    source.start(0, offset)
  }

  if (context) {
    const ctx = context
    for (const cue of Object.keys(CUE_URLS) as LaunchCue[]) {
      void fetch(CUE_URLS[cue])
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          buffers.set(cue, buffer)
          const askedAt = waiting.get(cue)
          if (askedAt !== undefined) {
            waiting.delete(cue)
            const late = ctx.currentTime - askedAt
            if (late <= LATE_JOIN_S) {
              start(buffer, late)
            }
          }
        })
        .catch(() => undefined)
    }
  }

  const play = (cue: LaunchCue): void => {
    const audible =
      context !== null && document.visibilityState === 'visible' && document.hasFocus()
    trace(cue, audible)
    if (!audible || !context) {
      return
    }
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined)
    }
    const buffer = buffers.get(cue)
    if (buffer) {
      start(buffer, 0)
    } else {
      waiting.set(cue, context.currentTime)
    }
  }

  const dispose = (): void => {
    const ctx = context
    context = null
    waiting.clear()
    if (ctx) {
      void ctx.close().catch(() => undefined)
    }
  }

  return {
    play,
    finish: () => {
      if (!context) {
        return
      }
      const now = context.currentTime
      for (const gain of ringing) {
        gain.gain.setValueAtTime(gain.gain.value, now)
        gain.gain.linearRampToValueAtTime(0, now + DUCK_S)
      }
      waiting.clear()
      play('exit')
      window.setTimeout(dispose, EXIT_TAIL_MS)
    },
    dispose
  }
}
