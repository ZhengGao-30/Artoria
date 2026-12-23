import { parseWorkerTerminalHostScope } from '../../../../../../../../shared/orchestration/workers/worker-terminal-host-scope'
import { getClaudeProfileRouter } from '../../../../../../../claude-accounts/profiles/routing/claude-profile-installed-router'
import type { OrcaRuntimeService } from '../../../../../../orca-runtime'
import type { OrchestrationDb } from '../../../../../../orchestration/db/orchestration-db'
import { recordWorkerLaunchAccount } from '../../../../../../orchestration/db/dispatch-context/worker-follow-up-lineage'
import { requireWorkerAuthority } from './worker-placement-topology'
import type { WorkerAgentPlacement } from './worker-start-agent-placement'

type CreatedPlacement = Pick<WorkerAgentPlacement, 'launchedAgent' | 'launch' | 'reopened'>

/** The Claude account a created terminal runs on, null for the System default login; undefined for
 *  another agent, and where another machine or a guest picks the account. */
function createdTerminalAccount(
  placed: CreatedPlacement,
  hostScope: string | null
): string | null | undefined {
  if (placed.reopened) {
    return placed.reopened.launchAccountId
  }
  const router = getClaudeProfileRouter()
  if (
    placed.launchedAgent !== 'claude' ||
    !router ||
    parseWorkerTerminalHostScope(hostScope)?.kind !== 'local'
  ) {
    return undefined
  }
  return placed.launch.account?.accountId ?? router.selectedProfile()?.accountId ?? null
}

/** Record created PTY custody before boot so user input can revoke ownership before worker-release cleanup.
 * Dispatch authority still waits for readiness; reused caller panes and structured sessions have no custody gap. */
export function recordCreatedWorkerTerminalCustody(
  runtime: OrcaRuntimeService,
  stage: { db: OrchestrationDb; dispatchId: string; worktreeId: string; terminalHandle: string },
  placed: CreatedPlacement | false
): void {
  if (!placed) {
    return
  }
  const authority = requireWorkerAuthority(runtime, stage.terminalHandle)
  stage.db.recordCreatedWorkerTerminalCustody({
    dispatchId: stage.dispatchId,
    handle: stage.terminalHandle,
    paneKey: authority.paneKey,
    processIncarnation: authority.processIncarnation,
    worktreeId: stage.worktreeId,
    hostScope: authority.hostScope ?? null
  })
  const accountId = createdTerminalAccount(placed, authority.hostScope ?? null)
  if (accountId !== undefined) {
    recordWorkerLaunchAccount(stage.db, stage.dispatchId, accountId)
  }
}
