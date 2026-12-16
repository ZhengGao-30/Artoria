import type { useAppStore } from '@/store/index'
import {
  agentModeFrontDeskSessionOptions,
  agentModeLaunchPrompt
} from '@/lib/agent-modes/agent-mode-launch'
import { getRepoIdFromWorktreeId } from '../../../../../../shared/worktree/id'
import type { LaunchSource } from '../../../../../../shared/telemetry/schemas/telemetry-property-schemas'
import type { LaunchAgentInNewTabArgs } from './launch-agent-in-new-tab-args'
import { resolveAgentLaunchExecutionContext } from './launch-agent-execution-context'

// Plain "open an agent here" entry points; feature launches (notes, reviews, recovery) keep their own prompt.
const USER_AGENT_LAUNCH_SOURCES: ReadonlySet<LaunchSource> = new Set<LaunchSource>([
  'tab_bar_quick_launch',
  'shortcut',
  'sidebar',
  'command_palette',
  'workspace_jump_palette'
])

function canApplyAgentModeDefaults(args: LaunchAgentInNewTabArgs): boolean {
  return (
    args.activate !== false &&
    USER_AGENT_LAUNCH_SOURCES.has(args.launchSource ?? 'tab_bar_quick_launch')
  )
}

/** Applies the bound mode's Front-Desk session options (model/effort) without injecting a user prompt. */
export function withAgentModeTabSessionOptions(
  args: LaunchAgentInNewTabArgs,
  store: ReturnType<typeof useAppStore.getState>
): LaunchAgentInNewTabArgs {
  if (!canApplyAgentModeDefaults(args) || args.sessionOptions) {
    return args
  }
  const projectId = getRepoIdFromWorktreeId(args.worktreeId)
  const sessionOptions = agentModeFrontDeskSessionOptions(store.settings, projectId, args.agent)
  return sessionOptions ? { ...args, sessionOptions } : args
}

/** A fresh terminal TUI agent opened in a mode-bound project starts with that mode's protocol as its first message. */
export function withAgentModeTabPrompt(
  args: LaunchAgentInNewTabArgs,
  store: ReturnType<typeof useAppStore.getState>
): LaunchAgentInNewTabArgs {
  // A terminal opened behind a chat that declined (activate: false) must not get the protocol twice.
  if (args.prompt?.trim() || !canApplyAgentModeDefaults(args)) {
    return args
  }
  const context = resolveAgentLaunchExecutionContext(store, args)
  const projectId = getRepoIdFromWorktreeId(args.worktreeId)
  const prompt = agentModeLaunchPrompt(
    store.settings,
    projectId,
    '',
    'unavailable' in context ? undefined : context.resolvedLaunchPlatform,
    args.agent
  )
  if (!prompt) {
    return args
  }
  const sessionOptions =
    args.sessionOptions ?? agentModeFrontDeskSessionOptions(store.settings, projectId, args.agent)
  // Multi-line text is pasted once the agent is ready, which every agent and shell accepts.
  return {
    ...args,
    prompt,
    promptDelivery: 'submit-after-ready',
    ...(sessionOptions ? { sessionOptions } : {})
  }
}
