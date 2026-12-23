import {
  LAUNCH_ACCOUNT_AUTO,
  LAUNCH_ACCOUNT_PROVIDERS,
  selectAccountForLaunch,
  type LaunchAccountCandidate,
  type LaunchAccountProvider,
  type LaunchAccountSelection,
  type LaunchAccountSelectionReason,
  type LaunchAccountUnusableReason
} from '../../../shared/agent-accounts/launch-account-selection'
import { resolveLocalAccountRuntimeTarget } from '../../../shared/agent-accounts/local-account-runtime'
import {
  LOCAL_USAGE_READINGS_HOST_ID,
  type UsageReadingsSnapshot
} from '../../../shared/agent-usage/rate-limits/usage-readings-types'
import { parseWslUncPath } from '../../../shared/file-access/wsl-paths'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { getClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-installed-router'
import {
  claudeStateFile,
  readClaudeFolderLogin
} from '../../claude-accounts/sign-in/claude-account-folder'
import {
  buildLaunchAccountCandidates,
  type LaunchAccountCandidateSettings
} from './launch-account-candidates'
import {
  refreshStaleLaunchUsage,
  type LaunchAccountDispatchRateLimits
} from './launch-account-usage-refresh'
import { hostSelectionId } from './host-account-mutation-queue'
import {
  getLaunchAccountInFlight,
  type InFlightTerminalProbe,
  type LaunchAccountPlacement
} from './launch-account-inflight'
import { hasAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { getManagedDataAccountService } from '../../managed-data-accounts/service'
import {
  launchAccountClaudeEnv,
  launchAccountCodexEnv,
  launchAccountGeminiEnv
} from './launch-account-env'

export type LaunchAccountDispatchSettings = LaunchAccountCandidateSettings &
  Partial<
    Pick<
      GlobalSettings,
      | 'accountAutoDispatch'
      | 'accountDispatchPreferred'
      | 'activeClaudeManagedAccountId'
      | 'activeClaudeManagedAccountIdsByRuntime'
      | 'activeCodexManagedAccountId'
      | 'activeCodexManagedAccountIdsByRuntime'
      | 'localAccountRuntime'
      | 'localAccountWslDistro'
      | 'localWindowsRuntimeDefault'
    >
  >

export type { LaunchAccountDispatchRateLimits }

export type LaunchAccountDispatchHost = InFlightTerminalProbe & {
  getSettings: () => LaunchAccountDispatchSettings
  /** Null where this host's desktop owns its accounts (a WSL orcad); dispatch then stays out. */
  getUsageRateLimits: () => LaunchAccountDispatchRateLimits | null
}

export type LaunchAccountDispatchRequest = {
  agent: string
  /** `auto`, a saved account id or email; absent follows the host's auto-dispatch setting. */
  requested?: string
  /** SSH workspaces run on another machine whose logins this host does not hold. */
  connectionId?: string | null
  workspacePath?: string
  /** The project runs its agents in WSL (or needs a WSL repair), away from host accounts. */
  runsInGuest?: boolean
  /** An orchestration worker: parallel workers each take their own account. */
  worker?: boolean
}

export type LaunchAccountDispatch = {
  provider: LaunchAccountProvider
  accountId: string
  reason: LaunchAccountSelectionReason
  /** The account's own folder. Empty only for a selected account whose login is System default's:
   *  it has none, so the launch follows the selection. */
  env: Record<string, string>
  /** The host had this account selected when it was chosen. */
  hostSelected: boolean
  warning?: string
  /** Call with the launched terminal's handle so in-flight counting follows its lifetime. */
  attach: (handle: string | undefined) => void
}

export class LaunchAccountRefusedError extends Error {}

export function launchAccountProviderOf(agent: string): LaunchAccountProvider | null {
  return agent === 'claude' || agent === 'codex' || agent === 'gemini' ? agent : null
}

let roundRobinCursor = 0

function claudeFolderUnusable(
  hostSelected: string | null
): ((accountId: string) => LaunchAccountUnusableReason | undefined) | undefined {
  const router = getClaudeProfileRouter()
  if (!router) {
    return undefined
  }
  return (accountId) => {
    if (router.coveredBySystemDefault(accountId)) {
      // Its login is System default's own: only the host selection can run it.
      return accountId === hostSelected ? undefined : 'unknown-credentials'
    }
    // Same cached read the Accounts pane uses to show "Sign in again".
    return readClaudeFolderLogin(claudeStateFile(router.accountHome(accountId)), 5_000)
      ? undefined
      : 'needs-sign-in'
  }
}

function launchCandidates(
  provider: LaunchAccountProvider,
  settings: LaunchAccountDispatchSettings,
  rateLimits: LaunchAccountDispatchRateLimits | null,
  savedReadings: UsageReadingsSnapshot | undefined,
  now: number
): LaunchAccountCandidate[] {
  const inFlight = getLaunchAccountInFlight()
  return buildLaunchAccountCandidates(
    provider,
    settings,
    provider === 'gemini' ? undefined : rateLimits?.cachedAccountUsage(provider, true),
    { inFlight: inFlight.counts(provider), workers: inFlight.workerCounts(provider) },
    now,
    provider === 'claude' ? claudeFolderUnusable(hostSelectionId(provider, settings)) : undefined,
    savedReadings
  )
}

function selectWithHost(
  provider: LaunchAccountProvider,
  settings: LaunchAccountDispatchSettings,
  rateLimits: LaunchAccountDispatchRateLimits | null,
  savedReadings: UsageReadingsSnapshot | undefined,
  now: number,
  request?: Pick<LaunchAccountDispatchRequest, 'requested' | 'worker'>
): LaunchAccountSelection {
  return selectAccountForLaunch({
    candidates: launchCandidates(provider, settings, rateLimits, savedReadings, now),
    ...(request?.requested !== undefined ? { requested: request.requested } : {}),
    autoDispatch: settings.accountAutoDispatch !== false,
    forWorker: request?.worker === true,
    preferredAccountId: settings.accountDispatchPreferred?.[provider] ?? null,
    now,
    // Only a launch takes a turn; reading where the next one would go does not.
    roundRobinCursor: request ? roundRobinCursor++ : roundRobinCursor
  })
}

export type LaunchDispatchState = {
  autoDispatch: boolean
  inFlight: Record<LaunchAccountProvider, Record<string, number>>
  /** The account the next auto launch would use; null keeps the host's selected account. */
  next: Record<LaunchAccountProvider, string | null>
}

/** What Settings shows: launches running per account and where the next one would go. */
export async function readLaunchDispatchState(
  host: LaunchAccountDispatchHost
): Promise<LaunchDispatchState> {
  const settings = host.getSettings()
  const rateLimits = host.getUsageRateLimits()
  const inFlight = getLaunchAccountInFlight()
  await inFlight.prune(host)
  const savedReadings = await rateLimits?.getUsageReadings?.(LOCAL_USAGE_READINGS_HOST_ID)
  const now = Date.now()
  const state: LaunchDispatchState = {
    autoDispatch: settings.accountAutoDispatch !== false,
    inFlight: { claude: {}, codex: {}, gemini: {} },
    next: { claude: null, codex: null, gemini: null }
  }
  for (const provider of LAUNCH_ACCOUNT_PROVIDERS) {
    state.inFlight[provider] = Object.fromEntries(inFlight.counts(provider))
    if (rateLimits || provider === 'gemini') {
      const selection = selectWithHost(provider, settings, rateLimits, savedReadings, now)
      state.next[provider] = selection.kind === 'account' ? selection.accountId : null
    }
  }
  return state
}

function resolvedHostSelectionId(
  provider: LaunchAccountProvider,
  settings: LaunchAccountDispatchSettings
): string | null {
  if (provider === 'gemini') {
    if (!hasAppEnvironment()) {
      return null
    }
    try {
      return getManagedDataAccountService().list('gemini').activeAccountId
    } catch {
      return null
    }
  }
  return hostSelectionId(provider, settings)
}

function accountEnv(
  provider: LaunchAccountProvider,
  settings: LaunchAccountDispatchSettings,
  accountId: string
): Record<string, string> | null {
  if (provider === 'gemini') {
    if (!hasAppEnvironment()) {
      return null
    }
    try {
      const env = getManagedDataAccountService().environmentForAccount('gemini', accountId)
      return env.GEMINI_CLI_HOME ? launchAccountGeminiEnv(env.GEMINI_CLI_HOME) : null
    } catch {
      return null
    }
  }
  if (provider === 'codex') {
    const account = settings.codexManagedAccounts?.find((entry) => entry.id === accountId)
    return account?.managedHomePath ? launchAccountCodexEnv(account.managedHomePath) : null
  }
  const router = getClaudeProfileRouter()
  // An account whose login is System default's own has no separate folder to pin.
  if (!router || router.coveredBySystemDefault(accountId)) {
    return null
  }
  return launchAccountClaudeEnv(router.accountHome(accountId))
}

/** Chooses the account a fresh launch on this host runs under. Undefined leaves the
 *  launch on the host's selected account; an explicit pick that cannot run throws. */
export async function dispatchLaunchAccount(
  host: LaunchAccountDispatchHost,
  request: LaunchAccountDispatchRequest
): Promise<LaunchAccountDispatch | undefined> {
  const explicit =
    request.requested !== undefined &&
    request.requested.trim().toLowerCase() !== LAUNCH_ACCOUNT_AUTO
  const provider = launchAccountProviderOf(request.agent)
  const refuseOrSkip = (message: string): undefined => {
    if (explicit) {
      throw new LaunchAccountRefusedError(message)
    }
    return undefined
  }
  if (!provider) {
    return refuseOrSkip(
      `--account applies to claude, codex, and gemini launches, not ${request.agent}.`
    )
  }
  let settings = host.getSettings()
  const rateLimits = host.getUsageRateLimits()
  if (
    request.connectionId ||
    request.runsInGuest ||
    (request.workspacePath && parseWslUncPath(request.workspacePath)) ||
    resolveLocalAccountRuntimeTarget({
      localAccountRuntime: settings.localAccountRuntime ?? 'auto',
      localAccountWslDistro: settings.localAccountWslDistro ?? null,
      localWindowsRuntimeDefault: settings.localWindowsRuntimeDefault ?? { kind: 'windows-host' }
    }).runtime !== 'host' ||
    (!rateLimits && provider !== 'gemini')
  ) {
    return refuseOrSkip(
      '--account picks among this host’s own saved accounts; this launch runs elsewhere.'
    )
  }
  const inFlight = getLaunchAccountInFlight()
  await inFlight.prune(host)
  const savedReadings = await rateLimits?.getUsageReadings?.(LOCAL_USAGE_READINGS_HOST_ID)
  if (!explicit && settings.accountAutoDispatch !== false && rateLimits && provider !== 'gemini') {
    const candidates = launchCandidates(provider, settings, rateLimits, savedReadings, Date.now())
    await refreshStaleLaunchUsage(provider, candidates, rateLimits, Date.now())
  }
  // Read again after the waits: an account may have been selected, paused or removed meanwhile.
  settings = host.getSettings()
  const now = Date.now()
  // Nothing awaits from here to `begin`, so parallel launches each see the ones before them.
  const selection = selectWithHost(provider, settings, rateLimits, savedReadings, now, request)
  if (selection.kind === 'refused') {
    throw new LaunchAccountRefusedError(selection.message)
  }
  const worker = request.worker === true
  if (selection.kind === 'host-selection') {
    if (worker) {
      console.info(`[accounts] ${provider} worker keeps the selected account (${selection.why})`)
    }
    return undefined
  }
  const { accountId, reason, warning } = selection
  const hostSelected = resolvedHostSelectionId(provider, settings) === accountId
  // A worker or a named account is pinned even to the selected account, so a selection change
  // during setup cannot move it; the person's own terminal there keeps following the selection.
  const pinned = !hostSelected || worker || request.requested !== undefined
  const env =
    (pinned ? accountEnv(provider, settings, accountId) : null) ?? (hostSelected ? {} : null)
  const named = request.requested?.trim() ?? accountId
  if (!env) {
    return refuseOrSkip(
      `Account ${explicit ? named : accountId} has no folder of its own to launch from.`
    )
  }
  const placement: LaunchAccountPlacement = {
    provider,
    accountId,
    reason,
    worker,
    ...(warning ? { warning } : {})
  }
  // By id even where the caller named an email: the log keeps no email.
  const warned = warning ? `; ${warning.replace(named, () => accountId)}` : ''
  console.info(
    `[accounts] ${provider} ${worker ? 'worker' : 'launch'} dispatched to account ${accountId} (${reason})${warned}`
  )
  const key = inFlight.begin(provider, accountId, now, worker)
  return {
    provider,
    accountId,
    reason,
    ...(warning ? { warning } : {}),
    env,
    hostSelected,
    attach: (handle) =>
      handle ? inFlight.attachHandle(key, handle, placement) : inFlight.release(key)
  }
}
