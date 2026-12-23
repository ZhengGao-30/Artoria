import type { AgentSessionAccountHome } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import type {
  AgentSessionExecutionLocation,
  AgentSessionRecord
} from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { hasExplicitLaunchAccount } from '../../../agent-launch/agent-launch-surface-factories'
import { getStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import {
  dispatchLaunchAccount,
  type LaunchAccountDispatch,
  type LaunchAccountDispatchHost
} from '../../../providers/accounts/launch-account-dispatch'
import {
  CHAT_INFLIGHT_PREFIX,
  getLaunchAccountInFlight
} from '../../../providers/accounts/launch-account-inflight'

type ChatLaunchAccountInput = {
  agent: string
  /** `--account`; absent follows the host's auto-dispatch setting. */
  account?: string
  worker: boolean
  location: Pick<AgentSessionExecutionLocation, 'executionHostId' | 'wslDistro'>
  workspacePath: string
}

/** The saved account a worker's chat, or one started with `--account`, starts on; undefined keeps
 *  the host's selected account. Throws only for a named account that cannot run here. */
export async function dispatchChatLaunchAccount(
  host: LaunchAccountDispatchHost,
  input: ChatLaunchAccountInput
): Promise<LaunchAccountDispatch | undefined> {
  if (!input.account && host.getSettings().accountAutoDispatch === false) {
    return undefined
  }
  const { executionHostId, wslDistro } = input.location
  try {
    return await dispatchLaunchAccount(host, {
      agent: input.agent,
      ...(input.account ? { requested: input.account } : {}),
      connectionId: executionHostId.startsWith('ssh:') ? executionHostId.slice(4) : null,
      workspacePath: input.workspacePath || undefined,
      runsInGuest: Boolean(wslDistro),
      worker: input.worker
    })
  } catch (error) {
    if (hasExplicitLaunchAccount(input.account)) {
      throw error
    }
    // Choosing an account must never stop a chat the host account could run.
    console.warn('[accounts] Chat account dispatch failed; using the selected account:', error)
    return undefined
  }
}

/** The account home a dispatched chat is created on, with the chat held to it and counted there. */
export async function resolveDispatchedChatHome(
  host: LaunchAccountDispatchHost,
  input: ChatLaunchAccountInput & { sessionId: string; launchEnv: NodeJS.ProcessEnv },
  resolveHome: (launchEnv: NodeJS.ProcessEnv) => Promise<AgentSessionAccountHome>
): Promise<AgentSessionAccountHome> {
  // A repeated create keeps the account its chat already has, and counts nothing twice.
  const created = getStructuredAgentSessionHost()?.deps.store.getRecord(input.sessionId)
  if (created) {
    return created.accountHome
  }
  const dispatched = await dispatchChatLaunchAccount(host, input)
  if (!dispatched) {
    return resolveHome(input.launchEnv)
  }
  try {
    if (dispatched.hostSelected && input.agent === 'codex') {
      // Codex prepares the selected account's home as it resolves it, which a pinned path skips.
      await resolveHome(input.launchEnv).catch(() => undefined)
    }
    const home = await resolveHome({ ...input.launchEnv, ...dispatched.env })
    getLaunchAccountInFlight().markDispatchedSession(
      input.sessionId,
      undefined,
      // `auto` chooses where an ordinary chat starts; from its next turn it follows the selection.
      input.worker || hasExplicitLaunchAccount(input.account) ? 'kept' : 'first-turn'
    )
    dispatched.attach(`${CHAT_INFLIGHT_PREFIX}${input.sessionId}`)
    return home
  } catch (error) {
    dispatched.attach(undefined)
    throw error
  }
}

/** What a new chat's record saves of its account: one a named account placed keeps it for good. */
export function createdChatAccount(
  input: { account?: string; envelope: { sessionId: string } },
  accountHome: AgentSessionAccountHome
): Pick<AgentSessionRecord, 'accountHome' | 'keepsLaunchAccount'> {
  return {
    accountHome,
    ...(hasExplicitLaunchAccount(input.account) &&
    getLaunchAccountInFlight().isDispatchedSession(input.envelope.sessionId)
      ? { keepsLaunchAccount: true as const }
      : {})
  }
}

/** Runs a create, then ends what it took of an account when it made no chat. */
export async function releasingUncreatedChatAccount<TCreated extends { ok: boolean }>(
  sessionId: string,
  create: () => Promise<TCreated>
): Promise<TCreated> {
  let created: TCreated | undefined
  try {
    created = await create()
    return created
  } finally {
    const inFlight = getLaunchAccountInFlight()
    if (
      !created?.ok &&
      inFlight.isDispatchedSession(sessionId) &&
      !getStructuredAgentSessionHost()?.deps.store.getRecord(sessionId)
    ) {
      inFlight.unmarkDispatchedSession(sessionId)
    }
  }
}
