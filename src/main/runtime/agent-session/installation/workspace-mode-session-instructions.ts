import { BoundedMap } from '../../../../shared/collections/bounded-map'
import type { RuntimeStore } from '../../construction/runtime-store-contract'
import type { OrcaRuntimeService } from '../../orca-runtime'
import { launchableModeAgents } from '../../../../shared/agent-modes/agent-mode-launchable-agents'
import {
  resolveWorkspaceAgentModeProtocol,
  type WorkspaceAgentModeProtocol
} from '../launch/workspace-agent-mode-instructions'

type BotSessionDeps = ReturnType<OrcaRuntimeService['botStructuredSessionHostDeps']>
type ModeSessionDeps = Pick<BotSessionDeps, 'resolveSessionInstructions' | 'turnContext'>
export type WorkspaceModeSessionRecord = Parameters<BotSessionDeps['resolveSessionInstructions']>[0]

/**
 * Appends the workspace's agent-mode protocol to a chat's instructions, and re-sends it on the next turn
 * whenever the mode (and so its instructions key) changes after launch.
 */
export function withWorkspaceModeInstructions(
  botDeps: ModeSessionDeps,
  resolveProtocol: (
    record: WorkspaceModeSessionRecord,
    launchDirectory: string
  ) => WorkspaceAgentModeProtocol | null
): ModeSessionDeps {
  const launches = new BoundedMap<
    string,
    { record: WorkspaceModeSessionRecord; launchDirectory: string; key: string; rebuilt: boolean }
  >({ maxEntries: 2_000 })
  return {
    resolveSessionInstructions: async (record, launchDirectory, linkedSkills, eachStart) => {
      const base = await botDeps.resolveSessionInstructions(
        record,
        launchDirectory,
        linkedSkills,
        eachStart
      )
      const protocol = resolveProtocol(record, launchDirectory)
      if (!protocol) {
        launches.delete(record.sessionId)
        return base
      }
      launches.set(record.sessionId, {
        record,
        launchDirectory,
        key: protocol.instructionsKey,
        rebuilt: eachStart
      })
      return base ? `${base}\n\n${protocol.prompt}` : protocol.prompt
    },
    turnContext: {
      ...botDeps.turnContext,
      launchedInstructions: (sessionId) =>
        botDeps.turnContext.launchedInstructions?.(sessionId) ??
        (() => {
          const tracked = launches.get(sessionId)
          return tracked ? { key: tracked.key, rebuilt: tracked.rebuilt } : null
        })(),
      plan: async (sessionId, message, held, clientMessageId) => {
        const botPlan = await botDeps.turnContext.plan(sessionId, message, held, clientMessageId)
        if (botPlan) {
          return botPlan
        }
        const tracked = launches.get(sessionId)
        if (!tracked) {
          return null
        }
        const protocol = resolveProtocol(tracked.record, tracked.launchDirectory)
        if (!protocol || held === protocol.instructionsKey) {
          return null
        }
        const text = held == null && tracked.key === protocol.instructionsKey ? '' : protocol.prompt
        return {
          text,
          instructionsKey: protocol.instructionsKey,
          given: () => {
            launches.set(sessionId, { ...tracked, key: protocol.instructionsKey })
          }
        }
      }
    }
  }
}

/** The mode protocol for a human-facing chat, compiled over the current settings, repos and enabled agents. */
export function workspaceModeSessionDeps(
  botDeps: ModeSessionDeps & Pick<BotSessionDeps, 'isBotHome'>,
  deps: {
    store: () => Pick<RuntimeStore, 'getSettings' | 'getRepos'>
    isWorkerChat: (record: WorkspaceModeSessionRecord) => boolean
  }
): ModeSessionDeps {
  return withWorkspaceModeInstructions(botDeps, (record, launchDirectory) => {
    const store = deps.store()
    const settings = store.getSettings()
    return resolveWorkspaceAgentModeProtocol({
      record,
      launchDirectory,
      settings,
      repos: store.getRepos(),
      // Turned-off agents compile to their route's fallback, so the Front-Desk never dispatches one.
      installedAgents: launchableModeAgents(settings.disabledTuiAgents),
      isBotHome: botDeps.isBotHome(record.location.workspaceId),
      isWorkerChat: deps.isWorkerChat(record)
    })
  })
}
