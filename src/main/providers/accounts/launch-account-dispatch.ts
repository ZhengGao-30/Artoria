import {
  LAUNCH_ACCOUNT_AUTO,
  LAUNCH_ACCOUNT_PROVIDERS,
  selectAccountForLaunch,
  type LaunchAccountProvider,
  type LaunchAccountSelection,
  type LaunchAccountSelectionReason,
  type LaunchAccountUnusableReason
} from '../../../shared/agent-accounts/launch-account-selection'
import { resolveLocalAccountRuntimeTarget } from '../../../shared/agent-accounts/local-account-runtime'
import { parseWslUncPath } from '../../../shared/file-access/wsl-paths'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { getClaudeProfileRouter } from '../../claude-accounts/profiles/routing/claude-profile-installed-router'
import {
  claudeStateFile,
  readClaudeFolderLogin
} from '../../claude-accounts/sign-in/claude-account-folder'
import type { RateLimitService } from '../../rate-limits/service/rate-limit-service'
import {
  buildLaunchAccountCandidates,
  type LaunchAccountCandidateSettings
} from './launch-account-candidates'
import { hostSelectionId } from './host-account-mutation-queue'
import { getLaunchAccountInFlight, type InFlightTerminalProbe } from './launch-account-inflight'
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

export type LaunchAccountDispatchRateLimits = Pick<RateLimitService, 'cachedAccountUsage'> &
  Partial<
    Pick<
      RateLimitService,
      'fetchInactiveClaudeAccountsOnOpen' | 'fetchInactiveCodexAccountsOnOpen'
    >
  >

export type LaunchAccountDispatchHost = InFlightTerminalProbe & {
  getSettings: () => LaunchAccountDispatchSettings
  /** Null where this host's desktop owns its accounts (a WSL orcad); dispatch then stays out. */
  getUsageRateLimits: () => LaunchAccountDispatchRateLimits | null
}

const PRE_DISPATCH_REFRESH_AFTER_MS = 10 * 60 * 1000
const PRE_DISPATCH_REFRESH_TIMEOUT_MS = 2_500

export type LaunchAccountDispatchRequest = {
  agent: string
  /** `auto`, a saved account id or email; absent follows the host's auto-dispatch setting. */
  requested?: string
  /** SSH workspaces run on another machine whose logins this host does not hold. */
  connectionId?: string | null
  workspacePath?: string
  /** The project runs its agents in WSL (or needs a WSL repair), away from host accounts. */
  runsInGuest?: boolean
}

export type LaunchAccountDispatch = {
  provider: LaunchAccountProvider
  accountId: string
  reason: LaunchAccountSelectionReason
  /** Empty when the pick is the host's selected account: its normal routing already applies. */
  env: Record<string, string>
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

function selectWithHost(
  provider: LaunchAccountProvider,
  settings: LaunchAccountDispatchSettings,
  rateLimits: LaunchAccountDispatchRateLimits | null,
  now: number,
  requested: string | undefined,
  advanceCursor = true
): LaunchAccountSelection {
  return selectAccountForLaunch({
    candidates: buildLaunchAccountCandidates(
      provider,
      settings,
      provider === 'gemini' ? undefined : rateLimits?.cachedAccountUsage(provider, true),
      getLaunchAccountInFlight().counts(provider),
      now,
      provider === 'claude'
        ? claudeFolderUnusable(hostSelectionId(provider, settings))
        : undefined
    ),
    ...(requested !== undefined ? { requested } : {}),
    autoDispatch: settings.accountAutoDispatch !== false,
    preferredAccountId: settings.accountDispatchPreferred?.[provider] ?? null,
    now,
    roundRobinCursor: advanceCursor ? roundRobinCursor++ : roundRobinCursor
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
  const now = Date.now()
  const state: LaunchDispatchState = {
    autoDispatch: settings.accountAutoDispatch !== false,
    inFlight: { claude: {}, codex: {}, gemini: {} },
    next: { claude: null, codex: null, gemini: null }
  }
  for (const provider of LAUNCH_ACCOUNT_PROVIDERS) {
    state.inFlight[provider] = Object.fromEntries(inFlight.counts(provider))
    if (rateLimits || provider === 'gemini') {
      const selection = selectWithHost(provider, settings, rateLimits, now, undefined, false)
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

async function maybeRefreshStaleInactiveAccounts(
  provider: LaunchAccountProvider,
  settings: LaunchAccountDispatchSettings,
  rateLimits: LaunchAccountDispatchRateLimits | null,
  now: number
): Promise<void> {
  if (!rateLimits || (provider !== 'claude' && provider !== 'codex')) {
    return
  }
  const refresh =
    provider === 'claude'
      ? rateLimits.fetchInactiveClaudeAccountsOnOpen?.bind(rateLimits)
      : rateLimits.fetchInactiveCodexAccountsOnOpen?.bind(rateLimits)
  if (!refresh) {
    return
  }
  const candidates = buildLaunchAccountCandidates(
    provider,
    settings,
    rateLimits.cachedAccountUsage(provider, true),
    getLaunchAccountInFlight().counts(provider),
    now,
    provider === 'claude' ? claudeFolderUnusable(hostSelectionId(provider, settings)) : undefined
  )
  const usable = candidates.filter((candidate) => !candidate.unusable)
  if (usable.length < 2) {
    return
  }
  const needsFreshness = usable.some(
    (candidate) => !candidate.usage || now - candidate.usage.updatedAt > PRE_DISPATCH_REFRESH_AFTER_MS
  )
  if (!needsFreshness) {
    return
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      refresh().catch(() => {}),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, PRE_DISPATCH_REFRESH_TIMEOUT_MS)
        timer.unref?.()
      })
    ])
  } finally {
    if (timer) {
      clearTimeout(timer)
    }
  }
}

/** Chooses the account a fresh terminal launch on this host runs under. Undefined leaves the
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
  const settings = host.getSettings()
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
  if (!explicit && settings.accountAutoDispatch !== false) {
    await maybeRefreshStaleInactiveAccounts(provider, settings, rateLimits, Date.now())
  }
  const now = Date.now()
  const selection = selectWithHost(provider, settings, rateLimits, now, request.requested)
  if (selection.kind === 'refused') {
    throw new LaunchAccountRefusedError(selection.message)
  }
  if (selection.kind === 'host-selection') {
    return undefined
  }
  const isHostSelection = resolvedHostSelectionId(provider, settings) === selection.accountId
  const env = isHostSelection ? {} : accountEnv(provider, settings, selection.accountId)
  if (!env) {
    return refuseOrSkip(`Account ${selection.accountId} has no folder of its own to launch from.`)
  }
  const key = inFlight.begin(provider, selection.accountId, now)
  return {
    provider,
    accountId: selection.accountId,
    reason: selection.reason,
    env,
    ...(selection.warning ? { warning: selection.warning } : {}),
    attach: (handle) =>
      handle
        ? inFlight.attachHandle(key, handle, { provider, accountId: selection.accountId })
        : inFlight.release(key)
  }
}
