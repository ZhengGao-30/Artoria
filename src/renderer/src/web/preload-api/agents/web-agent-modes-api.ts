import type { AgentModesApi } from '../../../../../preload/api/agent-modes/agent-modes-api'
import {
  AGENT_MODE_ARCHITECT_TIMEOUT_MS,
  type AgentModeArchitectResult
} from '../../../../../shared/agent-modes/agent-mode-architect-types'
import { callRuntimeResult } from '../../runtime/client/web-runtime-calls'

const WEB_AGENT_MODE_ARCHITECT_CALL_TIMEOUT_MS = AGENT_MODE_ARCHITECT_TIMEOUT_MS + 10_000

export function createWebAgentModesApi(): AgentModesApi {
  return {
    aiAssist: async (request): Promise<AgentModeArchitectResult> => {
      try {
        return await callRuntimeResult<AgentModeArchitectResult>(
          'agentModes.aiAssist',
          { request },
          WEB_AGENT_MODE_ARCHITECT_CALL_TIMEOUT_MS
        )
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    },
    cancelAiAssist: async (requestId): Promise<void> => {
      await callRuntimeResult('agentModes.cancelAiAssist', { requestId }).catch(() => undefined)
    }
  }
}
