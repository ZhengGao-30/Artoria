import { ipcRenderer } from 'electron'
import type {
  AgentModeArchitectRequest,
  AgentModeArchitectResult
} from '../../../shared/agent-modes/agent-mode-architect-types'
import type { AgentModesApi } from './agent-modes-api'

export const agentModesApi: AgentModesApi = {
  aiAssist: (request: AgentModeArchitectRequest): Promise<AgentModeArchitectResult> =>
    ipcRenderer.invoke('agentModes:aiAssist', request),
  cancelAiAssist: (requestId: string): Promise<void> =>
    ipcRenderer.invoke('agentModes:cancelAiAssist', requestId)
}
