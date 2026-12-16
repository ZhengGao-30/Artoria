import { isTuiAgent, TUI_AGENT_CONFIG } from '../agent-launch/catalog/tui-agent-config'
import { isTuiAgentEnabled } from '../agent-launch/catalog/tui-agent-selection'
import { AGENT_MODE_SELECTABLE_AGENTS } from './agent-mode-presets'

/**
 * Agents a mode's routes may launch: every known agent except the ones turned off in Settings. Ids that are not
 * launch agents stay listed, since nothing here can tell they are missing.
 */
export function launchableModeAgents(
  disabledAgents: Iterable<unknown> | null | undefined
): string[] {
  const known = new Set<string>([
    ...Object.keys(TUI_AGENT_CONFIG),
    ...AGENT_MODE_SELECTABLE_AGENTS.map((agent) => agent.id)
  ])
  return [...known].filter(
    (agent) => !isTuiAgent(agent) || isTuiAgentEnabled(agent, disabledAgents)
  )
}
