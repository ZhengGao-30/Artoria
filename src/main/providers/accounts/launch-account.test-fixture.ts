// What the launch account tests share: signed-in Claude accounts with real profile folders, the usage
// and terminals dispatch reads, and an orchestration database that already holds a worker's chat.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ClaudeManagedAccount } from '../../../shared/agent-accounts/managed-account-types'
import { indexAccountUsageObservations } from '../../../shared/agent-usage/rate-limits/account-usage-observations'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import { getDefaultSettings } from '../../../shared/orca-profiles/constants'
import { claudeProfileMarkerPath } from '../../claude-accounts/profiles/claude-profile-paths'
import { installClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-installed-router'
import { ClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-router'
import { claudeStateFile } from '../../claude-accounts/sign-in/claude-account-folder'
import { OrchestrationDb } from '../../runtime/orchestration/db/orchestration-db'
import {
  mintStructuredWorkerHandle,
  mintStructuredWorkerPaneKey,
  structuredWorkerIdentities
} from '../../runtime/orchestration/terminal-authority/structured-sessions/structured-worker-identity'
import { structuredWorkerProcessIncarnation } from '../../runtime/orchestration/terminal-authority/structured-sessions/structured-worker-incarnation'
import {
  dispatchLaunchAccount,
  type LaunchAccountDispatch,
  type LaunchAccountDispatchHost,
  type LaunchAccountDispatchRateLimits,
  type LaunchAccountDispatchRequest
} from './launch-account-dispatch'
import { installSavedWorkerLookup } from './launch-account-retention'

const cleanups: (() => void)[] = []

export function cleanUpLaunchAccounts(): void {
  for (const cleanUp of cleanups.splice(0).toReversed()) {
    cleanUp()
  }
}

export function claudeUsageReading(
  accountId: string,
  usedPercent: number,
  updatedAt = Date.now()
): ProviderRateLimits {
  const window = { usedPercent, resetsAt: updatedAt + 86_400_000, resetDescription: null }
  return {
    provider: 'claude',
    status: 'ok',
    updatedAt,
    error: null,
    usageMetadata: { readingAccount: { runtime: 'host', accountId, wslDistro: null } },
    session: { ...window, windowMinutes: 300 },
    weekly: { ...window, windowMinutes: 10_080 }
  }
}

/** Accounts named by the keys of `readings`, in that order, each signed in to its own folder. */
export function savedClaudeAccounts(
  readings: Record<string, ProviderRateLimits>,
  selected: string,
  refresh: Omit<LaunchAccountDispatchRateLimits, 'cachedAccountUsage'> = {}
) {
  const root = mkdtempSync(join(tmpdir(), 'orca-launch-accounts-'))
  const settings = getDefaultSettings(root)
  settings.accountAutoDispatch = true
  settings.claudeManagedAccounts = Object.keys(readings).map((id): ClaudeManagedAccount => ({
    id,
    email: `${id}@example.test`,
    authMethod: 'subscription-oauth',
    managedAuthPath: '',
    createdAt: 1,
    updatedAt: 1,
    lastAuthenticatedAt: 1
  }))
  const select = (accountId: string): void => {
    settings.activeClaudeManagedAccountId = accountId
    settings.activeClaudeManagedAccountIdsByRuntime = { host: accountId, wsl: {} }
  }
  select(selected)
  const router = new ClaudeProfileRouter({
    getSettings: () => settings,
    dataRoot: root,
    userHome: root,
    env: {},
    runSetup: async ({ profile }) => {
      writeFileSync(claudeProfileMarkerPath(profile), '')
      return { outcome: 'prepared', surfaces: {}, warnings: [] }
    }
  })
  for (const { id, email } of settings.claudeManagedAccounts) {
    mkdirSync(router.accountHome(id), { recursive: true })
    writeFileSync(
      claudeStateFile(router.accountHome(id), root),
      JSON.stringify({ oauthAccount: { emailAddress: email } })
    )
  }
  installClaudeProfileRouter(router)
  cleanups.push(() => {
    installClaudeProfileRouter(undefined)
    rmSync(root, { recursive: true, force: true })
  })
  const host: LaunchAccountDispatchHost = {
    // A copy each time, as the store replaces its settings on every change.
    getSettings: () => ({ ...settings }),
    getUsageRateLimits: () => ({
      cachedAccountUsage: () =>
        indexAccountUsageObservations(
          null,
          Object.entries(readings).map(([accountId, rateLimits]) => ({ accountId, rateLimits }))
        ),
      ...refresh
    }),
    isTerminalRunningAgent: async () => true,
    terminalExists: () => true
  }
  const dispatch = async (
    request: Partial<LaunchAccountDispatchRequest> = {}
  ): Promise<LaunchAccountDispatch | undefined> => {
    const dispatched = await dispatchLaunchAccount(host, { agent: 'claude', ...request })
    cleanups.push(() => dispatched?.attach(undefined))
    return dispatched
  }
  return { settings, router, host, select, dispatch }
}

/** An orchestration database with an open worker chat, as an app restart finds it: this process has
 *  loaded no worker. `opened` counts how often the database was asked for. */
export function savedWorkerChat(sessionId: string) {
  const db = new OrchestrationDb(':memory:')
  const { dispatch } = db.createStartingWorkerDispatch({
    taskSpec: 'worker',
    taskRunId: db.createRun({
      objective: 'spread',
      coordinatorHandle: null,
      coordinatorPaneKey: null
    }).id,
    creator: { kind: 'system' },
    maxDepth: 2,
    startOptions: { agent: 'claude' }
  })
  db.prepareStartingWorkerAuthority({
    dispatchId: dispatch.id,
    handle: mintStructuredWorkerHandle(),
    paneKey: mintStructuredWorkerPaneKey(sessionId),
    processIncarnation: structuredWorkerProcessIncarnation(sessionId),
    hostScope: JSON.stringify({ kind: 'local', hostId: 'local' }),
    worktreeId: 'repo::/work',
    setupState: 'not_applicable',
    effects: [],
    terminalOwnership: 'created'
  })
  const lookups = { opened: 0 }
  installSavedWorkerLookup(() => {
    lookups.opened += 1
    return db
  })
  structuredWorkerIdentities.clear()
  cleanups.push(() => {
    installSavedWorkerLookup(null)
    structuredWorkerIdentities.clear()
    db.close()
  })
  return { db, dispatchId: dispatch.id, lookups }
}
