import type {
  AgentModeArchitectRequest,
  AgentModeArchitectResult
} from '../../../shared/agent-modes/agent-mode-architect-types'

export type AgentModesApi = {
  /** Drafts a team or route change in a tool-free sandbox; never writes settings. */
  aiAssist: (request: AgentModeArchitectRequest) => Promise<AgentModeArchitectResult>
  cancelAiAssist: (requestId: string) => Promise<void>
}
