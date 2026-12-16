// What a launch in a mode-bound project changes: its default agent and the protocol its agent starts with.
import { isTuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent-config'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgentEnabled } from '../../../../shared/agent-launch/catalog/tui-agent-selection'
import {
  compileAgentModePrompt,
  effectiveStructuredEndpointOptions
} from '../../../../shared/agent-modes/agent-mode-routing-compiler'
import { resolveProjectAgentMode } from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { AgentModesGlobalSettings } from '../../../../shared/agent-modes/agent-mode-types'
import { getRepoIdFromWorktreeId } from '../../../../shared/worktree/id'

type ModeSettings = AgentModesGlobalSettings | null | undefined

/** The bound mode's Front-Desk agent when it is a launchable, enabled agent; null otherwise. */
export function agentModeFrontDeskAgent(
  settings: ModeSettings,
  projectId: string | null | undefined,
  disabledTuiAgents?: Iterable<unknown> | null
): TuiAgent | null {
  const agent = resolveProjectAgentMode(settings, projectId)?.frontDesk.agent
  return agent && isTuiAgent(agent) && isTuiAgentEnabled(agent, disabledTuiAgents) ? agent : null
}

/** The Front-Desk's model/effort (including Claude ultracode) as launch options when `agent` is the Front-Desk agent. */
export function agentModeFrontDeskSessionOptions(
  settings: ModeSettings,
  projectId: string | null | undefined,
  agent: string
): Record<string, string> | undefined {
  const mode = resolveProjectAgentMode(settings, projectId)
  if (!mode || mode.frontDesk.agent !== agent) {
    return undefined
  }
  const preferences = effectiveStructuredEndpointOptions(mode.frontDesk)
  return Object.keys(preferences).length > 0 ? preferences : undefined
}

export function projectIdForLaunchWorkspace(workspace: {
  repoId?: string
  worktreeId?: string
}): string | null {
  return (
    workspace.repoId ??
    (workspace.worktreeId ? getRepoIdFromWorktreeId(workspace.worktreeId) : null)
  )
}

/** The mode protocol compiled from the user's current settings when `agent` is the Front-Desk agent; null otherwise. */
export function agentModeLaunchPrompt(
  settings: ModeSettings,
  projectId: string | null | undefined,
  userPrompt: string,
  hostPlatform: NodeJS.Platform | undefined,
  agent?: string | null
): string | null {
  const mode = resolveProjectAgentMode(settings, projectId)
  if (!mode || (agent !== undefined && mode.frontDesk.agent !== agent)) {
    return null
  }
  return compileAgentModePrompt(mode, { userGoal: userPrompt, hostPlatform })
}
