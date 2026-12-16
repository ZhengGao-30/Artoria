import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from './lazy-ipc-handle-group'
import type { Store } from '../persistence/loading-store/store'
import type { CommitMessageAgentEnvironmentResolvers } from '../text-generation/execution/commit-message-agent-environment'
import type { AgentModeArchitectResult } from '../../shared/agent-modes/agent-mode-architect-types'
import {
  cancelAgentModeArchitect,
  runAgentModeArchitect
} from '../agent-modes/agent-mode-architect-service'

export function registerAgentModeHandlers(
  store: Store,
  agentEnvResolvers?: CommitMessageAgentEnvironmentResolvers,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  // Never rejects: every failure reaches the renderer as `{ ok: false }`, and nothing here writes settings.
  ipc.handle(
    'agentModes:aiAssist',
    async (_event, request: unknown): Promise<AgentModeArchitectResult> => {
      try {
        return await runAgentModeArchitect(request, {
          getSettings: () => store.getSettings(),
          getAgentEnvResolvers: () => agentEnvResolvers
        })
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }
  )

  ipc.handle('agentModes:cancelAiAssist', (_event, requestId: unknown) => {
    if (typeof requestId === 'string') {
      cancelAgentModeArchitect(requestId)
    }
  })
}
