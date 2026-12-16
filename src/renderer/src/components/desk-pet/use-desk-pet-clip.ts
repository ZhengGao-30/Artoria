import { useCallback, useEffect, useRef, useState } from 'react'
import { DESK_PET_IDLE_POOL, type DeskPetClipId } from '@/assets/anime/anime-pet-clips'
import type { DeskPetMood } from '@/assets/anime/anime-pet-sprites'
import { registerPoke, resolveDeskPetClip, type DeskPetPoke } from './desk-pet-clip-choice'
import { pickNextIdleClip } from './desk-pet-physics'

const IDLE_MIN_MS = 9000
const IDLE_MAX_MS = 16_000
/** A poke reaction never outlasts this, even when its clip cannot play or report its end. */
const POKE_MAX_MS = 6000

type Idle = { id: DeskPetClipId; play: number }
type Poke = { kind: DeskPetPoke; play: number }

function isIdleClip(id: DeskPetClipId): boolean {
  return DESK_PET_IDLE_POOL.some((idle) => idle === id)
}

/** Which clip Artoria plays, and how she reacts to pokes: drag and pokes first, then the team's
 *  state, and in quiet spells a breathe / look / stretch rotation every 9–16 s. One-shot clips hand
 *  back through `onClipEnded`. */
export function useDeskPetClip({
  dragging,
  mood,
  flashId,
  waiting,
  workingCount,
  thinking,
  paused,
  animated
}: {
  dragging: boolean
  mood: DeskPetMood
  /** Identity of the current happy/oops flash, so its reaction plays once per flash. */
  flashId: number | null
  waiting: boolean
  workingCount: number
  thinking: boolean
  /** The window is idle: the idle rotation holds. */
  paused: boolean
  /** Motion is on (clips play at all). */
  animated: boolean
}): {
  clipId: DeskPetClipId
  /** Bumped when the same clip should restart. */
  play: number
  onClipEnded: (clipId: DeskPetClipId) => void
  /** A click on her; returns the reaction it caused. */
  poke: () => DeskPetPoke
} {
  const [poke, setPoke] = useState<Poke | null>(null)
  const [happyPlayedFor, setHappyPlayedFor] = useState<number | null>(null)
  const [idle, setIdle] = useState<Idle>({ id: 'idle-breathe', play: 0 })
  const pokeTimes = useRef<number[]>([])
  const pokePlays = useRef(0)

  const clipId = resolveDeskPetClip({
    dragging,
    poke: poke?.kind ?? null,
    mood,
    happyPlayed: flashId !== null && happyPlayedFor === flashId,
    waiting,
    workingCount,
    thinking,
    idleClip: idle.id
  })
  const idling = isIdleClip(clipId)
  const play =
    clipId === 'click-wave' || clipId === 'click-pout'
      ? (poke?.play ?? 0)
      : clipId === 'state-happy' || clipId === 'state-oops'
        ? (flashId ?? 0)
        : idling
          ? idle.play
          : 0

  useEffect(() => {
    if (!idling || paused || !animated) {
      return
    }
    const timer = setTimeout(
      () => {
        const next = pickNextIdleClip(idle.id)
        // A new object either way, so the next round is scheduled even when she keeps breathing.
        setIdle({ id: next, play: next === idle.id ? idle.play : idle.play + 1 })
      },
      IDLE_MIN_MS + Math.random() * (IDLE_MAX_MS - IDLE_MIN_MS)
    )
    return () => clearTimeout(timer)
  }, [idling, paused, animated, idle])

  useEffect(() => {
    if (!poke) {
      return
    }
    const timer = setTimeout(() => setPoke(null), POKE_MAX_MS)
    return () => clearTimeout(timer)
  }, [poke])

  const onClipEnded = useCallback(
    (ended: DeskPetClipId): void => {
      if (ended === 'click-wave' || ended === 'click-pout') {
        setPoke(null)
      } else if (ended === 'state-happy') {
        setHappyPlayedFor(flashId)
      } else if (ended === 'idle-look' || ended === 'idle-stretch') {
        setIdle((current) => ({ id: 'idle-breathe', play: current.play + 1 }))
      }
    },
    [flashId]
  )

  const pokeNow = useCallback((): DeskPetPoke => {
    const { times, pout } = registerPoke(pokeTimes.current, Date.now())
    pokeTimes.current = times
    const kind: DeskPetPoke = pout ? 'pout' : 'wave'
    if (animated) {
      pokePlays.current += 1
      const next: Poke = { kind, play: pokePlays.current }
      // A wave already playing carries on; a pout always takes over.
      setPoke((current) => (kind === 'wave' && current ? current : next))
    }
    return kind
  }, [animated])

  return { clipId, play, onClipEnded, poke: pokeNow }
}
