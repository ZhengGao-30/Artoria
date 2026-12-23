import { existsSync } from 'node:fs'
import type { AgentSessionRecord } from '../../../shared/agent-session/lifecycle/agent-session-record'
import { agentSessionAccountHomePath } from '../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import { extractManagedAccountIdFromHomePath } from '../../../shared/agent-accounts/managed-account-home-path'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { getClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-installed-router'
import { resolveStructuredWorkerIdentityForSession } from '../../runtime/orchestration/terminal-authority/structured-sessions/structured-worker-authority'
import { structuredWorkerOwesWork } from '../../runtime/orchestration/terminal-authority/structured-sessions/structured-worker-custody'
import type { OrchestrationDb } from '../../runtime/orchestration/db/orchestration-db'
import { getLaunchAccountInFlight } from './launch-account-inflight'

/** The saved orchestration state, opened if this host has any; null when it has none. */
let savedWorkers: (() => OrchestrationDb | null) | null = null
/** Whether the account behind a chat's own folder was removed. */
let accountRemoved: (provider: string, accountId: string, home: string) => boolean = () => false
/** Chats the saved state already said are no worker: each ordinary chat is looked up once. */
const ordinaryChats = new Set<string>()

/** The chat host installs this at start, before any restored chat can launch. */
export function installSavedWorkerLookup(
  openDb: (() => OrchestrationDb | null) | null,
  isAccountRemoved: typeof accountRemoved = () => false
): void {
  savedWorkers = openDb
  accountRemoved = isAccountRemoved
  ordinaryChats.clear()
}

/** Whether a chat runs an orchestration worker, known from its saved row until this process has
 *  loaded that worker. */
export function isWorkerChat(sessionId: string): boolean {
  if (resolveStructuredWorkerIdentityForSession(sessionId, null) !== null) {
    return true
  }
  if (!savedWorkers || ordinaryChats.has(sessionId)) {
    return false
  }
  try {
    const db = savedWorkers()
    if (!db) {
      return false
    }
    if (resolveStructuredWorkerIdentityForSession(sessionId, db) !== null) {
      return true
    }
    ordinaryChats.add(sessionId)
  } catch (error) {
    // Unreadable orchestration state must not stop a chat from launching.
    console.warn('[accounts] Could not read whether a chat is a worker:', error)
  }
  return false
}

/** Whether a worker chat still has a task to finish. */
export function workerOwesWork(
  record: Pick<AgentSessionRecord, 'sessionId' | 'location'>
): boolean {
  try {
    return structuredWorkerOwesWork(savedWorkers?.() ?? null, record)
  } catch (error) {
    console.warn('[accounts] Could not read whether a worker still owes work:', error)
    return false
  }
}

export function savedAccountRemoved(
  settings: Partial<Pick<GlobalSettings, 'claudeManagedAccounts' | 'codexManagedAccounts'>>,
  provider: string,
  accountId: string,
  home: string
): boolean {
  if (provider !== 'claude' && provider !== 'codex') {
    return false
  }
  const saved =
    (provider === 'claude' ? settings.claudeManagedAccounts : settings.codexManagedAccounts) ?? []
  // A WSL host saves no accounts of its own: its desktop deletes a removed one's folder there.
  return (
    !saved.some(({ id }) => id === accountId) &&
    (Boolean(getClaudeProfileRouter()) || !existsSync(home))
  )
}

export function forgetWorkerChatLookup(sessionId: string): void {
  ordinaryChats.delete(sessionId)
}

/** Whether a chat's launches stay on the account it was created on instead of following the host's
 *  selection. Launch and next-message checks must agree, or each message restarts the agent. */
export function chatKeepsLaunchAccount(
  record: Pick<
    AgentSessionRecord,
    | 'sessionId'
    | 'provider'
    | 'accountHome'
    | 'keepsLaunchAccount'
    | 'providerSwitchedAtFence'
    | 'location'
  >
): boolean {
  const { sessionId, provider } = record
  const home = agentSessionAccountHomePath(record.accountHome)
  const accountId = extractManagedAccountIdFromHomePath(provider, home)
  // A worker on the System default login has no account id, and is held there just the same.
  const mayFollowSelection = accountId !== null || provider === 'claude' || provider === 'codex'
  const held =
    record.keepsLaunchAccount === true ||
    // Once switched to another agent, the chat is no longer on the account it was started with.
    (record.providerSwitchedAtFence === undefined &&
      getLaunchAccountInFlight().isDispatchedSession(sessionId)) ||
    (mayFollowSelection && isWorkerChat(sessionId))
  if (!held || !home || accountId === null || !accountRemoved(provider, accountId, home)) {
    return held
  }
  // A removed account holds only unfinished work, so that no launch quietly moves it.
  return workerOwesWork(record)
}
