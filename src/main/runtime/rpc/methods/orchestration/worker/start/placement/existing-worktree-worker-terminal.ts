import type { TuiAgent } from '../../../../../../../../shared/agent-launch/catalog/tui-agent'
import type { AgentLaunchPreferences } from '../../../../../../../../shared/agent-session/lifecycle/operations/agent-session-host-authority'
import type { RuntimeTerminalCreate } from '../../../../../../../../shared/terminal/runtime/runtime-terminal-create-contract'
import { launchWithDispatchedAccount } from '../../../../../../../agent-launch/agent-launch-account-dispatch'
import {
  homeTabListOf,
  type NewChatTabPerson
} from '../../../../../../../bots/team-share/teammate-rules'
import type { LaunchAccountPlacement } from '../../../../../../../providers/accounts/launch-account-inflight'
import type { OrcaRuntimeService } from '../../../../../../orca-runtime'
import { OrchestrationError } from '../../../../../../orchestration/orchestration-error'
import type { WorkerEffect } from './worker-placement-topology'

export async function createExistingWorktreeWorkerTerminal(args: {
  runtime: OrcaRuntimeService
  worktreeId: string
  agent: TuiAgent
  launchPreferences?: AgentLaunchPreferences
  startupPrompt?: string
  onStartupPromptCarry?: (carried: boolean) => void
  taskId: string
  effects: WorkerEffect[]
  /** Whom the worker's tab is for (`workerTabPerson`): a teammate's joins their own workspace. */
  person: NewChatTabPerson
  /** `--account`; absent follows the host's auto-dispatch setting. */
  account?: string
  onAccount?: (account: LaunchAccountPlacement) => void
}): Promise<RuntimeTerminalCreate> {
  // A terminal is its tab. The owner's work always names him, so no one here is a starter who is no
  // teammate of this agent (or a worker chat with no Run): their terminal has nowhere to open.
  if (args.person === 'no-one') {
    throw new OrchestrationError(
      'worker_starter_unknown',
      "This worker's starter doesn't share this agent, so Orca can't open its terminal in the agent's Home. Start it from a chat or terminal of someone the agent is shared with."
    )
  }
  const list = homeTabListOf(args.person, args.worktreeId, args.runtime.bots.list())
  const account = {
    agent: args.agent,
    worktreeId: args.worktreeId,
    requested: args.account,
    worker: true
  }
  const create = (accountEnv: Record<string, string> | undefined) =>
    args.runtime.createTerminal(`id:${args.worktreeId}`, {
      ...(list !== 'host' ? { holder: list } : {}),
      // Resolve ids through agent config; cursor alone opens the desktop app, its CLI is cursor-agent.
      startupAgent: args.agent,
      launchSource: 'orchestration',
      suppressStartupUpdatePrompt: true,
      ...(args.startupPrompt ? { startupPrompt: args.startupPrompt } : {}),
      ...(args.onStartupPromptCarry ? { onStartupPromptCarry: args.onStartupPromptCarry } : {}),
      ...(args.launchPreferences ? { launchPreferences: args.launchPreferences } : {}),
      title: `worker-${args.taskId}`,
      ...(accountEnv ? { accountEnv } : {}),
      // Worker creation is background work and must not pull the sidebar away.
      surfaceOwner: false
    })
  const terminal = await launchWithDispatchedAccount(
    args.runtime,
    account,
    create,
    (t) => t.handle,
    args.onAccount
  )
  args.effects.push({
    kind: 'terminal',
    role: 'agent',
    action: 'created',
    id: terminal.handle,
    surface: terminal.surface,
    warning: terminal.warning
  })
  return terminal
}
