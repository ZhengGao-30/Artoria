import { existsSync } from 'node:fs'
import { claudeTranscriptConfigDir } from '../../../shared/agent-accounts/claude/claude-pane-account-folder'
import { extractManagedAccountIdFromHomePath } from '../../../shared/agent-accounts/managed-account-home-path'
import type { AgentProviderSessionMetadata } from '../../../shared/agent-session/lifecycle/agent-session-resume'
import { normalizeRuntimePathForComparison } from '../../../shared/file-access/cross-platform-path'
import { parseWslUncPath } from '../../../shared/file-access/wsl-paths'
import { getClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-installed-router'
import type { ClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-router'
import { launchAccountClaudeEnv, launchSystemDefaultClaudeEnv } from './launch-account-env'
import { getLaunchAccountInFlight } from './launch-account-inflight'

const isInsideWsl = (folder: string): boolean =>
  folder.startsWith('/') || parseWslUncPath(folder) !== null

export type WorkerTerminalAccount = {
  /** Null on the System default login, which no saved account's count includes. */
  accountId: string | null
  env: Record<string, string>
}

/** The account a Claude worker's terminal resumes on: the saved one it was started on, else the one
 *  its transcript's folder belongs to. Null leaves the resume on the host's selection, as for a
 *  folder Artoria does not know. */
export function claudeWorkerTerminalAccount(
  agent: string,
  providerSession: AgentProviderSessionMetadata,
  launchAccountId?: string | null
): WorkerTerminalAccount | 'removed' | null {
  if (agent !== 'claude') {
    return null
  }
  const router = getClaudeProfileRouter()
  const folder = claudeTranscriptConfigDir(providerSession.transcriptPath)
  if (router && launchAccountId !== undefined) {
    return startedWorkerAccount(router, launchAccountId, folder)
  }
  // A folder inside WSL is picked by the guest's own routing; no launch from here can name it.
  if (!folder || (process.platform === 'win32' && isInsideWsl(folder))) {
    return null
  }
  const accountId = extractManagedAccountIdFromHomePath('claude', folder)
  if (accountId === null) {
    return router &&
      router.systemDefaultLogin() &&
      normalizeRuntimePathForComparison(folder) ===
        normalizeRuntimePathForComparison(router.systemDefaultHome())
      ? { accountId, env: launchSystemDefaultClaudeEnv() }
      : null
  }
  if (router ? !router.savedAccount(accountId) : !existsSync(folder)) {
    return 'removed'
  }
  return { accountId, env: launchAccountClaudeEnv(router?.accountHome(accountId) ?? folder) }
}

function startedWorkerAccount(
  router: ClaudeProfileRouter,
  accountId: string | null,
  folder: string | undefined
): WorkerTerminalAccount | 'removed' | null {
  if (accountId === null) {
    // The user's own CLAUDE_CONFIG_DIR for Claude was in force: it is again when the agent resumes.
    const usersOwnFolder =
      folder !== undefined &&
      extractManagedAccountIdFromHomePath('claude', folder) === null &&
      normalizeRuntimePathForComparison(folder) !==
        normalizeRuntimePathForComparison(router.systemDefaultHome())
    return usersOwnFolder ? null : { accountId, env: launchSystemDefaultClaudeEnv() }
  }
  if (!router.savedAccount(accountId)) {
    return 'removed'
  }
  return {
    accountId,
    env: router.coveredBySystemDefault(accountId)
      ? launchSystemDefaultClaudeEnv()
      : launchAccountClaudeEnv(router.accountHome(accountId))
  }
}

/** Counts a resumed worker on its account until the terminal it settles with ends. */
export function countResumedWorker(
  account: WorkerTerminalAccount | null
): (handle: string | null | undefined) => void {
  const accountId = account?.accountId
  if (!accountId) {
    return () => {}
  }
  const inFlight = getLaunchAccountInFlight()
  const key = inFlight.begin('claude', accountId, Date.now(), true)
  return (handle) =>
    handle
      ? inFlight.attachHandle(key, handle, { provider: 'claude', accountId, worker: true })
      : inFlight.release(key)
}
