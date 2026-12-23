import {
  cancelAgentModeArchitect,
  runAgentModeArchitect
} from '../../../../agent-modes/agent-mode-architect-service'
import type { AgentModeArchitectResult } from '../../../../../shared/agent-modes/agent-mode-architect-types'
import {
  AgentModesAiAssistParams,
  AgentModesCancelAiAssistParams
} from '../../../../../shared/rpc-contract/agent-modes/agent-modes-params'
import { defineMethod } from '../../core'

export const AGENT_MODES_METHODS = [
  defineMethod({
    name: 'agentModes.aiAssist',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentModesAiAssistParams,
    handler: async (params, { runtime }): Promise<AgentModeArchitectResult> => {
      try {
        return await runAgentModeArchitect(params.request, {
          getSettings: () => runtime.requireStore().getSettings(),
          getAgentEnvResolvers: () => runtime.getCommitMessageAgentEnvironmentResolvers?.()
        })
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }
  }),
  defineMethod({
    name: 'agentModes.cancelAiAssist',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentModesCancelAiAssistParams,
    handler: (params): { ok: true } => {
      cancelAgentModeArchitect(params.requestId)
      return { ok: true }
    }
  })
]
