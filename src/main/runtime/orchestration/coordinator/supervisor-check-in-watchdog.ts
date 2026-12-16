import type { AgentModesGlobalSettings } from '../../../../shared/agent-modes/agent-mode-types'
import type { AgentSessionStatusSummary } from '../../../../shared/agent-session/agent-session-wire'
import type { AgentJournalMessageItem } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import type { Repo } from '../../../../shared/repository/repo-types'
import { resolveWorkspaceAgentModeForWorktree } from '../../agent-session/launch/workspace-agent-mode-instructions'
import type { OrchestrationDb } from '../db/orchestration-db'
import { mintAgentSessionOperationId } from '../mailbox/structured-pointer/structured-pointer-operation-id'
import { structuredSessionMailTarget } from '../mailbox/routing/structured-session-mail-target'
import { sendAgentTurn, type StructuredAgentTurnHost } from '../turn-delivery/send-agent-turn'

export type ActiveWorkerDispatchRow = {
  dispatch_id: string
  run_id: string
  task_id: string
  assignee_handle: string | null
  assignee_session_id: string | null
  coordinator_session_id: string | null
  dispatched_at: string | null
  created_at: string | null
  progress_note: string | null
  task_title: string | null
  worktree_id: string | null
  worker_state: string | null
}

export type SupervisorWatchdogHost = StructuredAgentTurnHost & {
  readStatusSummary?: (id: string) => Pick<AgentSessionStatusSummary, 'status'> | undefined
  deps: {
    store: {
      getRecord: (sessionId: string) => {
        location: { workspaceId: string }
        lease: { runtimeFence: number }
      } | null
    }
  }
}

export type SupervisorCheckInWatchdogDeps = {
  getDb: () => Pick<OrchestrationDb, 'db'> | null
  getHost: () => SupervisorWatchdogHost | null
  getSettings: () => AgentModesGlobalSettings | null | undefined
  getRepos: () => readonly Pick<Repo, 'id' | 'path'>[]
  resolveCoordinatorSessionId?: (
    coordinatorRootId: string,
    db: Pick<OrchestrationDb, 'db'>
  ) => string
  now?: () => number
  tickMs?: number
}

const DEFAULT_CHECK_IN_INTERVAL_MINUTES = 5
const DEFAULT_TICK_MS = 30_000
const CALLER_KEY = 'agent-mode-supervisor-checkin'

const ACTIVE_DISPATCHES_SQL = `
  SELECT
    d.id AS dispatch_id,
    d.run_id AS run_id,
    d.task_id AS task_id,
    d.assignee_handle AS assignee_handle,
    d.assignee_orca_session_id AS assignee_session_id,
    COALESCE(
      d.creator_orca_session_id,
      CASE
        WHEN r.coordinator_orca_session_id_generation = r.consumer_generation
        THEN r.coordinator_orca_session_id
      END
    ) AS coordinator_session_id,
    d.dispatched_at AS dispatched_at,
    d.created_at AS created_at,
    d.progress_note AS progress_note,
    COALESCE(NULLIF(TRIM(t.display_name), ''), NULLIF(TRIM(t.task_title), ''), t.id) AS task_title,
    wd.worktree_id AS worktree_id,
    wd.state AS worker_state
  FROM dispatch_contexts d
  JOIN tasks t ON t.id = d.task_id
  LEFT JOIN runs r ON r.id = d.run_id
  LEFT JOIN worker_dispatches wd ON wd.dispatch_id = d.id
  WHERE d.status = 'dispatched'
`

/** SQLite `datetime('now')` writes UTC `YYYY-MM-DD HH:MM:SS` without timezone marker. */
export function parseOrchestrationTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) {
    return null
  }
  const trimmed = raw.trim()
  if (!trimmed) {
    return null
  }
  const iso = trimmed.includes('T') ? trimmed : `${trimmed.replace(' ', 'T')}Z`
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

function buildCheckInPrompt(
  intervalMinutes: number,
  dispatches: readonly ActiveWorkerDispatchRow[],
  nowMs: number
): string {
  const workerLines = dispatches.map((row) => {
    const startedMs =
      parseOrchestrationTimestampMs(row.dispatched_at) ??
      parseOrchestrationTimestampMs(row.created_at)
    const elapsedMin =
      startedMs !== null ? Math.max(0, Math.round((nowMs - startedMs) / 60_000)) : null
    const handle = row.assignee_handle ?? row.assignee_session_id ?? row.dispatch_id
    const title = row.task_title ?? row.task_id
    const state = row.worker_state ? `status=${row.worker_state}` : 'status=dispatched'
    const age = elapsedMin !== null ? `, running ~${elapsedMin}m` : ''
    const note = row.progress_note?.trim() ? `, note="${row.progress_note.trim()}"` : ''
    return `- [${title}] worker=\`${handle}\` (task=\`${row.task_id}\`, dispatch=\`${row.dispatch_id}\`, ${state}${age}${note})`
  })
  return [
    `[Scheduled Supervisor Review · every ${intervalMinutes}m]`,
    `You have ${dispatches.length} active background worker(s). Inspect their live status with \`orca orchestration check\` or \`orca orchestration worker-show --task-id <task-id>\`, intervene if any worker is stalled, errored, or off-spec, and send a concise progress report to the user in clear natural language:`,
    ...workerLines
  ].join('\n')
}

/**
 * Periodically wakes idle Front-Desk coordinators to inspect active background workers and report
 * progress back to the user according to the active mode's `supervisorCheckInMinutes` setting.
 */
export function createSupervisorCheckInWatchdog(deps: SupervisorCheckInWatchdogDeps) {
  const now = deps.now ?? Date.now
  const tickMs = deps.tickMs ?? DEFAULT_TICK_MS
  const lastCheckInAt = new Map<string, number>()
  const inFlight = new Set<string>()
  let timer: ReturnType<typeof setInterval> | null = null
  let stopped = false

  const queryDispatches = (db: Pick<OrchestrationDb, 'db'>): ActiveWorkerDispatchRow[] => {
    try {
      const statement = db.db.prepare(ACTIVE_DISPATCHES_SQL)
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SQLite statement rows match SELECT aliases.
      return statement.all() as ActiveWorkerDispatchRow[]
    } catch {
      return []
    }
  }

  const tick = async (): Promise<void> => {
    if (stopped) {
      return
    }
    const db = deps.getDb()
    const host = deps.getHost()
    if (!db || !host) {
      return
    }
    const nowMs = now()
    const rows = queryDispatches(db)
    const byCoordinator = new Map<string, ActiveWorkerDispatchRow[]>()
    for (const row of rows) {
      const rootId = row.coordinator_session_id?.trim()
      if (!rootId) {
        continue
      }
      const list = byCoordinator.get(rootId)
      if (list) {
        list.push(row)
      } else {
        byCoordinator.set(rootId, [row])
      }
    }

    for (const key of lastCheckInAt.keys()) {
      if (!byCoordinator.has(key)) {
        lastCheckInAt.delete(key)
      }
    }

    if (byCoordinator.size === 0) {
      return
    }

    const settings = deps.getSettings()
    const repos = deps.getRepos()
    const resolveSessionId =
      deps.resolveCoordinatorSessionId ??
      ((rootId: string, database: Pick<OrchestrationDb, 'db'>) =>
        structuredSessionMailTarget(
          rootId,
          // oxlint-disable-next-line typescript/consistent-type-assertions -- structural OrchestrationDb lookup.
          database as OrchestrationDb
        )?.sessionId ?? rootId)

    for (const [coordinatorRootId, dispatches] of byCoordinator) {
      if (stopped || inFlight.has(coordinatorRootId)) {
        continue
      }
      const liveSessionId = resolveSessionId(coordinatorRootId, db)
      const record = host.deps.store.getRecord(liveSessionId)
      if (!record) {
        continue
      }
      const mode = resolveWorkspaceAgentModeForWorktree(
        record.location.workspaceId,
        '',
        settings,
        repos
      )
      const intervalMinutes = mode?.supervisorCheckInMinutes ?? DEFAULT_CHECK_IN_INTERVAL_MINUTES
      if (intervalMinutes <= 0) {
        lastCheckInAt.delete(coordinatorRootId)
        continue
      }

      const status = host.readStatusSummary?.(liveSessionId)?.status
      if (status === 'working' || status === 'attention') {
        continue
      }

      let lastAt = lastCheckInAt.get(coordinatorRootId)
      if (lastAt === undefined) {
        const latestDispatchMs = dispatches.reduce<number | null>((best, row) => {
          const ts =
            parseOrchestrationTimestampMs(row.dispatched_at) ??
            parseOrchestrationTimestampMs(row.created_at)
          if (ts === null) {
            return best
          }
          return best === null || ts > best ? ts : best
        }, null)
        lastAt = latestDispatchMs !== null ? Math.min(latestDispatchMs, nowMs) : nowMs
        lastCheckInAt.set(coordinatorRootId, lastAt)
      }

      const elapsedMs = nowMs - lastAt
      if (elapsedMs < intervalMinutes * 60_000) {
        continue
      }

      lastCheckInAt.set(coordinatorRootId, nowMs)
      inFlight.add(coordinatorRootId)
      const body: AgentJournalMessageItem = {
        kind: 'message',
        role: 'user',
        blocks: [{ type: 'text', text: buildCheckInPrompt(intervalMinutes, dispatches, nowMs) }]
      }
      try {
        await sendAgentTurn({
          kind: 'structured-session',
          host,
          sessionId: liveSessionId,
          callerKey: CALLER_KEY,
          admissionOnly: true,
          turn: {
            body,
            delivery: 'queue',
            operationId: mintAgentSessionOperationId(nowMs),
            expectedRuntimeFence: record.lease.runtimeFence
          }
        })
      } catch (error) {
        console.warn('[orchestration] supervisor check-in delivery failed', {
          sessionId: liveSessionId,
          error
        })
      } finally {
        inFlight.delete(coordinatorRootId)
      }
    }
  }

  return {
    tick,
    start: () => {
      if (timer || stopped) {
        return
      }
      timer = setInterval(() => {
        void tick()
      }, tickMs)
      timer.unref?.()
    },
    stop: () => {
      stopped = true
      if (timer) {
        clearInterval(timer)
        timer = null
      }
      lastCheckInAt.clear()
      inFlight.clear()
    }
  }
}
