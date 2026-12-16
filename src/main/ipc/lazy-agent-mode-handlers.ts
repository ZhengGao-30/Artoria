import type { Store } from '../persistence/loading-store/store'
import type { CommitMessageAgentEnvironmentResolvers } from '../text-generation/execution/commit-message-agent-environment'
import { registerLazyIpcHandleGroup } from './lazy-ipc-handle-group'

export const AGENT_MODE_IPC_CHANNELS = ['agentModes:aiAssist', 'agentModes:cancelAiAssist'] as const

export function registerLazyAgentModeHandlers(
  store: Store,
  agentEnvResolvers?: CommitMessageAgentEnvironmentResolvers
): void {
  registerLazyIpcHandleGroup(AGENT_MODE_IPC_CHANNELS, async (ipc) => {
    const { registerAgentModeHandlers } = await import('./agent-modes')
    registerAgentModeHandlers(store, agentEnvResolvers, ipc)
  })
}
