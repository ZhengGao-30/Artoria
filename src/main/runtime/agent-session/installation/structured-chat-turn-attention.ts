import { getStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import type { RuntimeStore } from '../../construction/runtime-store-contract'
import { createSupervisorCheckInWatchdog } from '../../orchestration/coordinator/supervisor-check-in-watchdog'
import type { OrchestrationDb } from '../../orchestration/db/orchestration-db'
import { chatWorkerTurnStopReporter } from '../../orchestration/workers/turn-stops/chat-worker-turn-stops'

type TurnStopReporterDeps = Parameters<typeof chatWorkerTurnStopReporter>[0]

/** Tells a coordinator how a chat worker's turn stopped, and checks in on a quiet supervisor. */
export function structuredChatTurnAttention(context: {
  workerTurnStopReportDeps: Omit<TurnStopReporterDeps, 'openExistingDb'>
  getExistingOrchestrationDb: () => OrchestrationDb | null
  getOrchestrationDbIfAvailable: () => OrchestrationDb | null
  requireStore: () => RuntimeStore
}) {
  const turnReporter = chatWorkerTurnStopReporter({
    ...context.workerTurnStopReportDeps,
    openExistingDb: () => context.getExistingOrchestrationDb()
  })
  const watchdog = createSupervisorCheckInWatchdog({
    getDb: context.getOrchestrationDbIfAvailable,
    getHost: () => getStructuredAgentSessionHost(),
    getSettings: () => context.requireStore().getSettings(),
    getRepos: () => context.requireStore().getRepos()
  })
  return {
    onTurnAttention: turnReporter.onTurnAttention,
    start: () => {
      turnReporter.start()
      watchdog.start()
    },
    stop: () => {
      watchdog.stop()
      turnReporter.stop()
    }
  }
}
