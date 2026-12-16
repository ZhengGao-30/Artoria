// `agent-mode:<id>` group ids are view-only targets that bind a project to a mode; no host ever stores them,
// so every write to one is intercepted here.
import type { AgentModeProjectBindings } from '../../../../shared/agent-modes/agent-mode-types'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../shared/agent-modes/agent-mode-ids'

const AGENT_MODE_GROUP_PREFIX = 'agent-mode:'

/** The two always-visible sections, top to bottom. */
export const SIDEBAR_AGENT_MODE_IDS = [RESEARCH_MODE_ID, ENGINEERING_MODE_ID] as const

export function agentModeGroupId(modeId: string): string {
  return `${AGENT_MODE_GROUP_PREFIX}${modeId}`
}

export function agentModeIdFromGroupId(groupId: string | null | undefined): string | null {
  return groupId?.startsWith(AGENT_MODE_GROUP_PREFIX)
    ? groupId.slice(AGENT_MODE_GROUP_PREFIX.length) || null
    : null
}

export type AgentModeGroupMove = {
  /** Settings write to make first; absent when bindings stay as they are. */
  nextBindings?: AgentModeProjectBindings
  /** True when the move ends at the binding; false continues with the host-side group move. */
  done: boolean
}

/** A move into an `agent-mode:` target binds the project; moves between real groups never touch its binding. */
export function planAgentModeGroupMove(
  bindings: AgentModeProjectBindings | undefined,
  projectId: string,
  groupId: string | null
): AgentModeGroupMove {
  const targetModeId = agentModeIdFromGroupId(groupId)
  const current = bindings?.[projectId]
  if (targetModeId) {
    return current === targetModeId
      ? { done: true }
      : { nextBindings: { ...bindings, [projectId]: targetModeId }, done: true }
  }
  // Bound projects sit in their real group (no mode sections are drawn), so grouping is independent of the bay.
  return { done: false }
}

/** Bindings without `projectId`: the project leaves its mode and keeps its group. */
export function withoutAgentModeBinding(
  bindings: AgentModeProjectBindings | undefined,
  projectId: string
): AgentModeProjectBindings {
  const { [projectId]: _removed, ...rest } = bindings ?? {}
  return rest
}

/** Applies the binding half of a group move; true when nothing is left for the project's host to do. */
export async function applyAgentModeGroupMove(
  store: {
    settings: Pick<GlobalSettings, 'agentModeProjectBindings'> | null
    updateSettings: (updates: Partial<GlobalSettings>) => Promise<void>
  },
  projectId: string,
  groupId: string | null
): Promise<boolean> {
  const move = planAgentModeGroupMove(store.settings?.agentModeProjectBindings, projectId, groupId)
  if (move.nextBindings) {
    await store.updateSettings({ agentModeProjectBindings: move.nextBindings })
  }
  return move.done
}
