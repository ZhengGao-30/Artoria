import { createContext, useEffect, useState } from 'react'

export type AnimeMascotMood = 'neutral' | 'working' | 'happy' | 'oops' | 'sleepy'

/** How a finished turn ended, when the agent's status says: a failure worries, a stop is plain. */
export type AnimeTurnEnding = 'failure' | 'interrupted' | null

/** How long a turn's ending face lingers before the mascot settles back. */
const ENDING_MS = 4000
/** Quiet time before the mascot dozes off. */
const SLEEPY_AFTER_MS = 4 * 60_000

/** The chat's mascot mood and agent, for the reactions drawn inside its surface. */
export const AnimeMascotContext = createContext<{
  mood: AnimeMascotMood
  agent: string | null
  /** The model the agent reports for this pane, when it does. */
  model?: string | null
} | null>(null)

type Live = 'neutral' | 'working' | 'oops'
/** `awaiting`: the pane still says working at turn end, so the face waits for its verdict. */
type Track = { conversation: string; live: Live; rest: AnimeMascotMood; awaiting: boolean }

function endingFace(ending: AnimeTurnEnding): AnimeMascotMood {
  return ending === 'failure' ? 'oops' : ending === 'interrupted' ? 'neutral' : 'happy'
}

/** Maps one conversation's live state to a mascot reaction: working bobs, a turn that completes
 *  cheers for a moment, a failed turn or a question worries, a long quiet spell dozes. Keyed by
 *  conversation, so a surface reused for another chat never carries this one's mood over; the
 *  transition is derived during render, so no commit shows a stale face. */
export function useAnimeMascotMood({
  conversation,
  working,
  attention,
  ending,
  paneWorking = false,
  stopped = false
}: {
  conversation: string
  working: boolean
  attention: boolean
  ending: AnimeTurnEnding
  /** The agent's own status still says working (it lags a local stop). */
  paneWorking?: boolean
  /** The person stopped this turn here. */
  stopped?: boolean
}): AnimeMascotMood {
  const live: Live = attention ? 'oops' : working ? 'working' : 'neutral'
  const settledEnding: AnimeTurnEnding = stopped ? 'interrupted' : ending
  const [track, setTrack] = useState<Track>({
    conversation,
    live,
    rest: 'neutral',
    awaiting: false
  })
  let next = track
  if (track.conversation !== conversation) {
    next = { conversation, live, rest: 'neutral', awaiting: false }
  } else if (track.live !== live) {
    const ended = live === 'neutral' && track.live === 'working'
    const awaiting = ended && paneWorking && !stopped
    next = {
      conversation,
      live,
      rest: ended && !awaiting ? endingFace(settledEnding) : 'neutral',
      awaiting
    }
  } else if (live === 'neutral' && track.awaiting && (!paneWorking || stopped)) {
    next = { ...track, rest: endingFace(settledEnding), awaiting: false }
  } else if (live === 'neutral' && track.rest === 'happy' && settledEnding !== null) {
    // The turn's outcome can land a beat after it stopped working.
    next = { ...track, rest: endingFace(settledEnding) }
  }
  if (next !== track) {
    setTrack(next)
  }
  const { rest } = next
  useEffect(() => {
    if (live !== 'neutral' || rest === 'sleepy') {
      return
    }
    const settled = rest === 'neutral'
    const timer = setTimeout(
      () => setTrack((current) => ({ ...current, rest: settled ? 'sleepy' : 'neutral' })),
      settled ? SLEEPY_AFTER_MS : ENDING_MS
    )
    return () => clearTimeout(timer)
  }, [conversation, live, rest])
  return live === 'neutral' ? rest : live
}
