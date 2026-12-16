import { useEffect, useRef } from 'react'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { agentModeFrontDeskAgent } from '@/lib/agent-modes/agent-mode-launch'

/** Choosing a mode-bound project selects its Front-Desk agent; a later pick by the user stands. */
export function useAgentModeComposerAgent(args: {
  repoId: string | null | undefined
  settings: GlobalSettings | null | undefined
  disabledTuiAgents: readonly TuiAgent[]
  /** A restored draft already carries the user's own pick for the first project. */
  draftAgent: TuiAgent | null | undefined
  setTuiAgent: (agent: TuiAgent) => void
}): void {
  const { repoId, settings, disabledTuiAgents, draftAgent, setTuiAgent } = args
  const appliedRepoId = useRef<string | null | undefined>(draftAgent ? repoId : undefined)
  useEffect(() => {
    if (appliedRepoId.current === repoId) {
      return
    }
    appliedRepoId.current = repoId
    const agent = agentModeFrontDeskAgent(settings, repoId, disabledTuiAgents)
    if (agent) {
      setTuiAgent(agent)
    }
  }, [repoId, settings, disabledTuiAgents, setTuiAgent])
}
