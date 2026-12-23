import type { PtySpawnOperationState, PtySpawnExecutionFacts } from './spawn-operation-state'
import {
  captureSavedResumeCleanup,
  chooseSavedResumeFreshLaunch,
  resumeSpawnRefusal,
  suppressSavedResumeLaunch,
  type ResumeSpawnAdmission,
  type ResumeSpawnRefusal
} from '../host-env/saved-resume-admission'
import { CLAUDE_PROFILE_MISSING_MESSAGE } from '../../../../shared/agent-accounts/claude/claude-profile-routing'
import type { RefusedPaneResume } from '../../../../shared/agent-status/contracts/agent-status-ipc-payload'
import { applyLaunchAccountOverride } from '../../../providers/accounts/launch-account-env'
import {
  claudeWorkerTerminalAccount,
  countResumedWorker,
  type WorkerTerminalAccount
} from '../../../providers/accounts/worker-terminal-account'
import { resumedTerminalWorker } from '../../../runtime/orchestration/db/dispatch-context/resumed-terminal-worker'

/** The account a restored pane's worker resumes on; null for any other terminal, and for a finished
 *  worker whose account was removed: both follow the host's selection. */
function restoredWorkerAccount(
  ctx: PtySpawnOperationState,
  paneKey: string | null,
  { agent, providerSession }: RefusedPaneResume
): ReturnType<typeof claudeWorkerTerminalAccount> {
  if (agent !== 'claude') {
    return null
  }
  try {
    const db = ctx.deps.runtime?.getExistingOrchestrationDb()
    const worker = db && resumedTerminalWorker(db, paneKey, agent, providerSession)
    if (!worker) {
      return null
    }
    const account = claudeWorkerTerminalAccount(agent, providerSession, worker.launchAccountId)
    return account !== 'removed' || worker.owesWork ? account : null
  } catch (error) {
    // Unreadable orchestration state must not stop a pane from coming back.
    console.warn('[pty] Could not read whether a restored pane is a worker:', error)
    return null
  }
}

/** Capture the acquired pane's source once; only the physical-fresh branch judges its launch. */
export async function prepareSavedPtyResume(
  ctx: PtySpawnOperationState,
  facts: PtySpawnExecutionFacts
): Promise<{
  chooseFresh: (inherited?: ResumeSpawnRefusal) => Promise<void>
  /** Call once the pane's new process is committed. */
  countWorker: () => void
}> {
  let workerAccount: WorkerTerminalAccount | null = null
  const args = ctx.args
  args.launchConfig = facts.launchConfig
  const captured: ResumeSpawnAdmission | null =
    args.resumeOrigin === 'saved' && args.launchAgent && args.resumeProviderSession
      ? {
          verdict: 'admitted',
          refused: { agent: args.launchAgent, providerSession: args.resumeProviderSession }
        }
      : null
  await captureSavedResumeCleanup(
    ctx.deps.runtime,
    ctx.deps.store,
    facts.savedResumePaneKey ?? null,
    captured,
    args.worktreeId
  )
  const chooseFresh = async (inherited?: ResumeSpawnRefusal): Promise<void> => {
    const env = { ...ctx.spawnOptions.env }
    ctx.spawnOptions.env = env
    ctx.resumeAdmission =
      inherited ??
      (await chooseSavedResumeFreshLaunch(
        ctx.deps.runtime,
        args,
        ctx.expectedWslDistro,
        ctx.spawnOptions
      ))
    const admitted = ctx.resumeAdmission?.verdict === 'admitted' ? ctx.resumeAdmission : null
    const worker =
      admitted && restoredWorkerAccount(ctx, facts.savedResumePaneKey ?? null, admitted.refused)
    if (admitted && worker === 'removed') {
      // A plain shell keeps the conversation's record; the worker never moves to another account.
      console.warn(`[pty] A worker's pane was not resumed: ${CLAUDE_PROFILE_MISSING_MESSAGE}`)
      suppressSavedResumeLaunch(args, ctx.spawnOptions)
      ctx.resumeAdmission = { ...admitted, verdict: 'unverifiable' }
    } else if (worker && worker !== 'removed') {
      workerAccount = worker
      Object.assign(env, worker.env)
      applyLaunchAccountOverride(env, false)
    }
    if (captured && ctx.resumeAdmission) {
      ctx.resumeAdmission = {
        ...ctx.resumeAdmission,
        refused: captured.refused,
        sourceRecord: captured.sourceRecord
      }
    }
    if (resumeSpawnRefusal(ctx.resumeAdmission)) {
      facts.suppressRefusedLaunch?.()
    }
  }
  return {
    chooseFresh,
    countWorker: () => {
      if (workerAccount) {
        countResumedWorker(workerAccount)(
          facts.preAllocatedHandle ??
            (facts.savedResumePaneKey &&
              ctx.deps.runtime?.getTerminalHandleForPaneKey(facts.savedResumePaneKey))
        )
      }
    }
  }
}
