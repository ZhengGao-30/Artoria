import type {
  AgentModeProfile,
  AgentModeProjectBindings
} from '../../../../../shared/agent-modes/agent-mode-types'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../shared/agent-modes/agent-mode-ids'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { SidebarFeedDomains } from '../../../../../shared/sidebar-list/feed/sidebar-feed-domains'
import type { WorkspaceRow } from '../../../../../shared/sidebar-list/feed-facts/workspace-rows'
import type { HostScopedWorktreeKey } from '../../../../../shared/worktree/host-qualified-identity'

export type Bay = typeof RESEARCH_MODE_ID | typeof ENGINEERING_MODE_ID

/** The built-in bay the active mode is, or null for a custom mode. */
export function activeBay(activeModeId: string | undefined): Bay | null {
  return activeModeId === RESEARCH_MODE_ID || activeModeId === ENGINEERING_MODE_ID
    ? activeModeId
    : null
}

export function otherBay(bay: Bay): Bay {
  return bay === RESEARCH_MODE_ID ? ENGINEERING_MODE_ID : RESEARCH_MODE_ID
}

/** The user's own teams: every mode that is not one of the two built-in bays. */
export function customAgentModes(modes: readonly AgentModeProfile[]): AgentModeProfile[] {
  return modes.filter((mode) => activeBay(mode.id) === null)
}

/**
 * Projects bound to the other built-in bay leave the list while this bay is active. Unbound projects and projects
 * bound to a custom mode always stay, so switching bays never hides a project that belongs to neither.
 */
export function isRepoInOtherBay(
  repoId: string,
  bindings: AgentModeProjectBindings | undefined,
  bay: Bay | null
): boolean {
  return bay !== null && bindings?.[repoId] === otherBay(bay)
}

export function reposForBay(
  repos: readonly Repo[],
  bindings: AgentModeProjectBindings | undefined,
  bay: Bay | null
): readonly Repo[] {
  if (bay === null || !repos.some((repo) => isRepoInOtherBay(repo.id, bindings, bay))) {
    return repos
  }
  return repos.filter((repo) => !isRepoInOtherBay(repo.id, bindings, bay))
}

/**
 * Whether the active mode's list leaves this project out. A built-in bay hides only the other bay's projects. A
 * custom mode hides projects bound to any other existing mode; a binding to a deleted mode counts as unbound, and an
 * unknown active id hides nothing, so a project is never lost.
 */
export function isRepoHiddenInMode(
  repoId: string,
  bindings: AgentModeProjectBindings | undefined,
  activeModeId: string | undefined,
  knownModeIds: ReadonlySet<string>
): boolean {
  const bay = activeBay(activeModeId)
  if (bay !== null) {
    return isRepoInOtherBay(repoId, bindings, bay)
  }
  if (!activeModeId || !knownModeIds.has(activeModeId)) {
    return false
  }
  const bound = bindings?.[repoId]
  return bound !== undefined && bound !== activeModeId && knownModeIds.has(bound)
}

/** The active mode's projects; the same array when nothing is hidden. */
export function reposForMode(
  repos: readonly Repo[],
  bindings: AgentModeProjectBindings | undefined,
  activeModeId: string | undefined,
  knownModeIds: ReadonlySet<string>
): readonly Repo[] {
  const hidden = (repo: Repo): boolean =>
    isRepoHiddenInMode(repo.id, bindings, activeModeId, knownModeIds)
  return repos.some(hidden) ? repos.filter((repo) => !hidden(repo)) : repos
}

/** The feed without the rows of projects in `hidden` (another mode's); same object when nothing is hidden. */
export function withoutBayHiddenRows(
  domains: SidebarFeedDomains,
  hidden: ReadonlySet<string> | undefined
): SidebarFeedDomains {
  if (!hidden || hidden.size === 0) {
    return domains
  }
  let kept: Map<HostScopedWorktreeKey, WorkspaceRow> | null = null
  for (const [key, row] of domains.workspaces) {
    if (hidden.has(row.repoId)) {
      kept ??= new Map(domains.workspaces)
      kept.delete(key)
    }
  }
  return kept ? { ...domains, workspaces: kept } : domains
}
