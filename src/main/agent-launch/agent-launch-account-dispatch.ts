import type { Repo } from '../../shared/repository/repo-types'
import { isWslShellName } from '../../shared/shell/launch/local-windows-terminal-runtime'
import { resolveLocalPtyOptions } from '../workspaces/execution-host/local-project-runtime-pty-options'
import { agentLaunchProjectRuntime } from '../runtime/terminal/launch/agent-launch-scope-runtime'
import type { TerminalWorkspaceLaunchScope } from '../runtime/orchestration/terminal-authority/structured-sessions/runtime-legacy-worker-terminal-recovery-types'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import {
  dispatchLaunchAccount,
  launchAccountProviderOf,
  LaunchAccountRefusedError,
  type LaunchAccountDispatch,
  type LaunchAccountDispatchHost
} from '../providers/accounts/launch-account-dispatch'

export type TerminalLaunchAccountRuntime = Pick<
  OrcaRuntimeService,
  | 'requireStore'
  | 'getUsageRateLimits'
  | 'isTerminalRunningAgent'
  | 'getTerminalPtyIdForHandle'
  | 'getPtyLivenessVerdict'
  | 'showTerminalWorkspaceLaunchScope'
>

export type TerminalLaunchAccountArgs = {
  agent: string
  /** `--account`: `auto`, a saved account id or email. Absent follows the host setting. */
  requested?: string | undefined
  /** A desktop-prepared account env (WSL orcad) already decided the account. */
  explicitAccountEnv?: Readonly<Record<string, string>>
  /** An orchestration worker takes its own account and stays on it. */
  worker?: boolean
} & ({ worktreeId: string; repo?: never } | { repo: Repo; worktreeId?: never })

/** What dispatch reads from this runtime: its settings, usage and the lifetimes of its terminals. */
export function terminalLaunchAccountHost(
  runtime: Omit<TerminalLaunchAccountRuntime, 'showTerminalWorkspaceLaunchScope'>
): LaunchAccountDispatchHost {
  return {
    getSettings: () => runtime.requireStore().getSettings(),
    getUsageRateLimits: () => runtime.getUsageRateLimits(),
    isTerminalRunningAgent: (handle) => runtime.isTerminalRunningAgent(handle),
    // A closed pane's handle can still name its PTY, so only the exit verdict tells it ended.
    terminalExists: (handle) => {
      const ptyId = runtime.getTerminalPtyIdForHandle(handle)
      return ptyId !== null && runtime.getPtyLivenessVerdict(ptyId)?.status !== 'exited'
    }
  }
}

/** Whether the agent's PTY runs in WSL, resolved as its spawn resolves it. */
function launchRunsInGuest(
  store: ReturnType<TerminalLaunchAccountRuntime['requireStore']>,
  scope: TerminalWorkspaceLaunchScope,
  agent: string
): boolean {
  const projectRuntime = agentLaunchProjectRuntime(
    store,
    scope,
    launchAccountProviderOf(agent) ?? undefined
  )
  // Only a WSL runtime needs repair, and its spawn refuses rather than fall back to the host.
  if (projectRuntime?.status === 'repair-required') {
    return true
  }
  // Without a project runtime the PTY runs the configured Windows shell, which may be wsl.exe.
  const pty = resolveLocalPtyOptions(store.getSettings(), projectRuntime, undefined, {
    deferGitBashFallback: true
  })
  return isWslShellName(pty.shellOverride)
}

/** The account a fresh agent terminal on this host runs under; undefined keeps the host's
 *  selected account. Throws only for an explicit `--account` that cannot run here. */
export async function dispatchTerminalLaunchAccount(
  runtime: TerminalLaunchAccountRuntime,
  args: TerminalLaunchAccountArgs
): Promise<LaunchAccountDispatch | undefined> {
  if (args.explicitAccountEnv && Object.keys(args.explicitAccountEnv).length > 0) {
    return undefined
  }
  try {
    const scope: TerminalWorkspaceLaunchScope = args.repo
      ? {
          id: args.repo.id,
          path: args.repo.path,
          connectionId: args.repo.connectionId ?? null,
          repo: args.repo,
          folderWorkspace: null
        }
      : await runtime.showTerminalWorkspaceLaunchScope(`id:${args.worktreeId}`)
    const owner = scope.repo?.executionHostId
    const connectionId = scope.connectionId ?? (owner && owner !== 'local' ? owner : null)
    return await dispatchLaunchAccount(terminalLaunchAccountHost(runtime), {
      agent: args.agent,
      ...(args.requested ? { requested: args.requested } : {}),
      connectionId,
      workspacePath: scope.path,
      // A WSL pane cannot use a host account's folder.
      runsInGuest: !connectionId && launchRunsInGuest(runtime.requireStore(), scope, args.agent),
      ...(args.worker ? { worker: true } : {})
    })
  } catch (error) {
    if (error instanceof LaunchAccountRefusedError) {
      throw error
    }
    // Choosing an account must never stop a launch the host account could run.
    console.warn('[accounts] Launch account dispatch failed; using the selected account:', error)
    return undefined
  }
}

export function withDispatchedAccountEnv(
  accountEnv: Readonly<Record<string, string>> | undefined,
  dispatched: LaunchAccountDispatch | undefined
): Record<string, string> | undefined {
  if (!dispatched || Object.keys(dispatched.env).length === 0) {
    return accountEnv ? { ...accountEnv } : undefined
  }
  return { ...dispatched.env, ...accountEnv }
}

/** Releases the dispatched account's in-flight count when a launch step fails before attach. */
export function releaseDispatchOnError<T>(
  dispatched: LaunchAccountDispatch | undefined,
  step: Promise<T>
): Promise<T> {
  return step.catch((error: unknown) => {
    dispatched?.attach(undefined)
    throw error
  })
}

/** Dispatches, launches with the account env, and keeps the account's in-flight count tied to the
 *  terminal `handleOf` names; a failed launch releases it. */
export async function launchWithDispatchedAccount<T>(
  runtime: TerminalLaunchAccountRuntime,
  args: TerminalLaunchAccountArgs | null,
  launch: (accountEnv: Record<string, string> | undefined) => Promise<T>,
  handleOf: (result: T) => string | undefined,
  onDispatched?: (dispatched: LaunchAccountDispatch) => void
): Promise<T> {
  const dispatched = args ? await dispatchTerminalLaunchAccount(runtime, args) : undefined
  if (dispatched) {
    onDispatched?.(dispatched)
  }
  try {
    const result = await launch(withDispatchedAccountEnv(args?.explicitAccountEnv, dispatched))
    dispatched?.attach(handleOf(result))
    return result
  } catch (error) {
    dispatched?.attach(undefined)
    throw error
  }
}
