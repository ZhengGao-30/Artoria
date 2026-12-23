import { defaultClaudeConfigDir, claudeConfigDirEnvPatch } from './claude-config-dir-pin'
import type { ClaudeAccountRecipe } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-acquired-account'
import type { ClaudeProfileRouter } from '../../../claude-accounts/profiles/routing/claude-profile-router'
import { isDirectory } from '../../../claude-accounts/profiles/claude-profile-homes'
import { claudeProfileMissing } from '../../../claude-accounts/profiles/routing/claude-profile-launch-errors'
import { applyClaudeEnvPatch } from '../../../claude-accounts/runtime-auth/environment'
import { LAUNCH_ACCOUNT_CLAUDE_DIR_ENV } from '../../../providers/accounts/launch-account-env'
import {
  chatKeepsLaunchAccount,
  workerOwesWork
} from '../../../providers/accounts/launch-account-retention'
import { resolveStructuredClaudeAccountHomePath } from '../../../runtime/agent-session/environment/structured-agent-account-home'
import {
  CLAUDE_INJECTED_CONFIG_DIR_ENV,
  CLAUDE_PROFILE_POINTER_ENV
} from '../../../../shared/agent-accounts/claude/claude-profile-routing'
import { extractManagedAccountIdFromHomePath } from '../../../../shared/agent-accounts/managed-account-home-path'
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { normalizeRuntimePathForComparison } from '../../../../shared/file-access/cross-platform-path'
import { ORCAD_WSL_HOST_ENV } from '../../../../shared/remote-runtime/serve-supervisor/orcad-server-launch-env'
import { isWslGuestProcessAsync } from '../../../wsl/filesystem/wsl-guest-windows-drive-path'

/** A WSL host has no local router; its desktop sends the profile pointer for every account choice. */
export async function followsDesktopClaudeSelection(
  overlay: Record<string, string> | undefined,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): Promise<boolean> {
  return (
    Boolean(overlay?.[CLAUDE_PROFILE_POINTER_ENV]) &&
    env[ORCAD_WSL_HOST_ENV] === '1' &&
    (await isWslGuestProcessAsync(env, platform))
  )
}

/** The saved account whose profile folder on this host `home` is. */
export function managedAccountIdForClaudeHome(
  router: ClaudeProfileRouter,
  home: string
): string | null {
  const accountId = extractManagedAccountIdFromHomePath('claude', home)
  return accountId &&
    router.savedAccount(accountId) &&
    normalizeRuntimePathForComparison(router.accountHome(accountId)) ===
      normalizeRuntimePathForComparison(home)
    ? accountId
    : null
}

/** Whether this launch stays on the account its chat has, whatever the host selects now. */
export function claudeLaunchKeepsRecordAccount(input: {
  router: ClaudeProfileRouter | undefined
  record: Parameters<typeof chatKeepsLaunchAccount>[0]
  /** The account a still-running agent was started under (`keptClaudeAgentAccountHome`). */
  keptHome: string | null
  overlay: Readonly<Record<string, string | undefined>> | undefined
}): boolean {
  const { router, record, keptHome, overlay } = input
  return (
    chatKeepsLaunchAccount(record) ||
    Boolean(overlay?.[LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]?.trim()) ||
    Boolean(router && keptHome && managedAccountIdForClaudeHome(router, keptHome))
  )
}

/** The saved account a record's folder belongs to, by id: the recorded path may be outdated. */
function savedRecordAccountId(router: ClaudeProfileRouter, recordHome: string): string | null {
  const accountId = extractManagedAccountIdFromHomePath('claude', recordHome)
  return accountId && router.savedAccount(accountId) ? accountId : null
}

/** A removed account's folder is gone with its login, so its chats follow the selection. A WSL host
 *  has no router; there only the missing folder tells. */
function recordAccountRemoved(
  router: ClaudeProfileRouter | undefined,
  recordHome: string
): boolean {
  return (
    extractManagedAccountIdFromHomePath('claude', recordHome) !== null &&
    (router ? savedRecordAccountId(router, recordHome) === null : !isDirectory(recordHome))
  )
}

/** Refuses a start that would move unfinished work to another account; its coordinator decides
 *  who takes it over. */
export function refuseRemovedClaudeWorkerAccount(
  router: ClaudeProfileRouter | undefined,
  record: Pick<AgentSessionRecord, 'sessionId' | 'location'>,
  recordHome: string
): void {
  if (recordAccountRemoved(router, recordHome) && workerOwesWork(record)) {
    throw claudeProfileMissing()
  }
}

async function prepareRecordAccount(
  router: ClaudeProfileRouter,
  env: Record<string, string>,
  recordHome: string
): Promise<ClaudeAccountRecipe> {
  const accountId = savedRecordAccountId(router, recordHome)
  const home = accountId
    ? await router.prepareAccountLaunch(accountId).catch((error: unknown) => {
        // A failed refresh must not stop a folder that already holds the login.
        if (isDirectory(router.accountHome(accountId))) {
          return router.accountHome(accountId)
        }
        throw error
      })
    : recordHome
  applyClaudeEnvPatch(
    env,
    accountId ? { CLAUDE_CONFIG_DIR: home } : claudeConfigDirEnvPatch(home, { env })
  )
  // Not injected, so a nested shell keeps this account instead of following the selection pointer.
  delete env[CLAUDE_INJECTED_CONFIG_DIR_ENV]
  return accountId
    ? { route: 'managed', accountId, home }
    : { route: 'system', home, configDir: env.CLAUDE_CONFIG_DIR ?? null }
}

/** The account a launch runs under is the current selection, unless the chat keeps its own; the
 *  receipt records what it used. */
export async function prepareClaudeLaunchAccount(
  router: ClaudeProfileRouter | undefined,
  env: Record<string, string>,
  recordHome: string,
  followDesktopSelection = false,
  keepRecordAccount = false
): Promise<ClaudeAccountRecipe> {
  if (!router) {
    if (keepRecordAccount && followDesktopSelection) {
      // The desktop hands its selection to a WSL host as this variable.
      delete env.CLAUDE_CONFIG_DIR
      delete env[CLAUDE_INJECTED_CONFIG_DIR_ENV]
      applyClaudeEnvPatch(env, claudeConfigDirEnvPatch(recordHome, { env }))
    }
    const home =
      followDesktopSelection && !keepRecordAccount ? defaultClaudeConfigDir(env) : recordHome
    return { route: 'system', home, configDir: env.CLAUDE_CONFIG_DIR ?? null }
  }
  if (keepRecordAccount && !recordAccountRemoved(router, recordHome)) {
    return prepareRecordAccount(router, env, recordHome)
  }
  const preparation = await router.prepareLaunch()
  const home =
    preparation.provenance === 'system'
      ? await resolveStructuredClaudeAccountHomePath({
          launchEnv: env,
          wslDistro: null,
          getClaudeConfigDirectory: () => router.systemDefaultHome()
        })
      : preparation.configDir
  applyClaudeEnvPatch(env, preparation.envPatch)
  return preparation.provenance.startsWith('profile:')
    ? { route: 'managed', accountId: preparation.provenance.slice('profile:'.length), home }
    : { route: 'system', home, configDir: env.CLAUDE_CONFIG_DIR ?? null }
}

/** Pins the account a launch would run under now, without preparing its folder: managed settings
 *  can refuse flags per account, so flag checks must ask as that account. */
export async function withClaudeLaunchAccountPin(
  router: ClaudeProfileRouter | undefined,
  env: Record<string, string>,
  recordHome: string,
  followDesktopSelection = false,
  keepRecordAccount = false
): Promise<Record<string, string>> {
  if (keepRecordAccount && !(router && recordAccountRemoved(router, recordHome))) {
    const accountId = router ? savedRecordAccountId(router, recordHome) : null
    const keptHome = router && accountId ? router.accountHome(accountId) : recordHome
    return { ...env, ...claudeConfigDirEnvPatch(keptHome, { env }) }
  }
  const home = router
    ? await resolveStructuredClaudeAccountHomePath({
        launchEnv: env,
        wslDistro: null,
        purpose: 'identity',
        getClaudeConfigDirectory: () => router.systemDefaultHome()
      })
    : followDesktopSelection
      ? defaultClaudeConfigDir(env)
      : recordHome
  return { ...env, ...claudeConfigDirEnvPatch(home, { env }) }
}
