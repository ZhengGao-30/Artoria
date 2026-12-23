import type { AgentProviderSessionMetadata } from '../../../../../shared/agent-session/lifecycle/agent-session-resume'
import { agentProviderSessionsEqual } from '../../../../../shared/agent-session/lifecycle/resume/agent-provider-session-equality'
import type { OrchestrationDb } from '../orchestration-db'
import {
  readWorkerResumeSession,
  savedWorkerLaunchAccount,
  type WorkerResumeSession
} from './worker-follow-up-lineage'

export type ResumedTerminalWorker = Pick<WorkerResumeSession, 'launchAccountId'> & {
  /** Whether the worker still has a task to finish. */
  owesWork: boolean
}

/** The worker that resuming this conversation in this pane brings back: its own pane, or the
 *  conversation of one that slept or closed and comes back in another pane. The user's own
 *  terminal, once lent to a worker, stays the user's. */
export function resumedTerminalWorker(
  db: Pick<OrchestrationDb, 'db'>,
  paneKey: string | null,
  agent: string,
  providerSession: AgentProviderSessionMetadata
): ResumedTerminalWorker | null {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this projection selects exactly these columns.
  const rows = db.db
    .prepare(
      `SELECT r.resume_session AS resume_session,
              r.pane_key IS ? AND r.ownership_state != 'released' AS holds_pane,
              w.state IN ('starting', 'ready', 'start_unknown', 'stopping', 'stop_unknown') AS owes
         FROM worker_terminal_resources r
         LEFT JOIN worker_dispatches w ON w.dispatch_id = r.owner_dispatch_id
        WHERE r.ownership_state NOT IN ('external', 'user_owned')
          AND ((r.pane_key = ? AND r.ownership_state != 'released')
            OR instr(r.resume_session, ?) > 0)
        ORDER BY owes DESC, r.updated_at DESC, r.rowid DESC`
    )
    .all(paneKey, paneKey, JSON.stringify(providerSession.id)) as {
    resume_session: string | null
    holds_pane: number
    owes: number | null
  }[]
  const row = rows.find((candidate) => {
    const saved = readWorkerResumeSession(candidate)
    return (
      (paneKey !== null && candidate.holds_pane === 1) ||
      (saved?.agent === agent &&
        agentProviderSessionsEqual(agent, saved.providerSession, providerSession))
    )
  })
  return row ? { owesWork: row.owes === 1, ...savedWorkerLaunchAccount(row) } : null
}
