import { useAppStore } from '@/store'
import type { AnimeTurnEnding } from '../../../anime/use-anime-mascot-mood'
import { agentMainAgentVerdict } from '../../../../../../shared/agent-status/lifecycle/agent-main-agent-verdict'

/** The chat's own pane status for its mascot: whether the agent waits on the user (blocked or
 *  waiting for input) and how its last turn ended. Reads this pane's entry only, never another
 *  split's under the same tab. */
export function useNativeChatPaneMoodStatus(paneKey: string | null | undefined): {
  attention: boolean
  ending: AnimeTurnEnding
  model: string | null
  /** The pane's status still says working. */
  paneWorking: boolean
} {
  const attention = useAppStore((state) => {
    const status = paneKey ? state.agentStatusByPaneKey?.get(paneKey)?.state : undefined
    return status === 'blocked' || status === 'waiting'
  })
  const ending = useAppStore((state): AnimeTurnEnding => {
    const entry = paneKey ? state.agentStatusByPaneKey?.get(paneKey) : undefined
    if (entry?.state !== 'done' || entry.sessionBoundary) {
      return null
    }
    // Only a success (or no verdict at all) cheers: faults worry, stops and unknown ends stay plain.
    const verdict = agentMainAgentVerdict(entry)
    return verdict === 'failure' || verdict === 'interruption'
      ? 'failure'
      : verdict === 'cancellation' || verdict === 'superseded' || verdict === 'unconfirmed'
        ? 'interrupted'
        : null
  })
  const model = useAppStore((state) =>
    paneKey ? (state.agentStatusByPaneKey?.get(paneKey)?.model ?? null) : null
  )
  const paneWorking = useAppStore((state) =>
    paneKey ? state.agentStatusByPaneKey?.get(paneKey)?.state === 'working' : false
  )
  return { attention, ending, model, paneWorking }
}
