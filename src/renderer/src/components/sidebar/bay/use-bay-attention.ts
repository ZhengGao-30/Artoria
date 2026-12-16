import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { getIndexedRepoMap } from '@/store/repos/repository-catalog-index'
import { getLiveAgentStatusByWorktreeId } from '@/lib/workspace/activity/worktree-activity-state'
import { useBotListedWorktreeIdentities } from '@/components/bots/use-bot-listed-worktree-identities'
import { countUnreadWorktreesInBucket } from '@/attention/unread/unread-badge-count'
import {
  getVisibleWorkspaceHostIdSet,
  worktreeMatchesVisibleHost
} from '../worktree-list/listing/visible-worktree-host-scope'
import { isWorkspaceOwnedBySomeoneElse } from '../../../../../shared/workspace-view/workspace-creator-visibility'
import { getSettingsFocusedExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { indexHiddenProjects } from '../../../../../shared/project/catalog/hidden-projects'
import { withoutBotListedWorktrees } from '../../../../../shared/sidebar-list/selection/visible-worktrees'

/**
 * True when a workspace of a project bound to `modeId` (a built-in bay or a custom team) is unread (the bold row) or
 * has an agent waiting on you. The rows go through the sidebar's own predicates: bot-listed and hidden-project rows
 * leave, and the dock badge's count drops archived, retired, other-host and other-device rows.
 */
export function selectBayNeedsAttention(
  state: AppState,
  modeId: string,
  botListed: ReadonlySet<string>
): boolean {
  const bindings = state.settings?.agentModeProjectBindings
  if (!bindings) {
    return false
  }
  const repoIds = state.repos.filter((repo) => bindings[repo.id] === modeId).map((repo) => repo.id)
  if (repoIds.length === 0) {
    return false
  }
  const defaultHostId = getSettingsFocusedExecutionHostId(state.settings)
  const hidden = indexHiddenProjects(state.repos, defaultHostId)
  const scope = {
    repoMap: getIndexedRepoMap(state.repos),
    visibleHostIds: getVisibleWorkspaceHostIdSet(state),
    defaultHostId,
    hiddenOtherDevicePairings: state.hideWorkspacesFromOtherDevices
      ? (state.pairedDeviceIdByEnvironmentId?.resolve() ?? null)
      : null
  }
  const byRepo = selectWorktreesByRepo(state)
  const listedIds = new Set<string>()
  for (const repoId of repoIds) {
    const rows = withoutBotListedWorktrees(byRepo[repoId] ?? [], botListed).filter(
      (worktree) => !hidden.isRowHidden(worktree)
    )
    if (countUnreadWorktreesInBucket(rows, scope).count > 0) {
      return true
    }
    for (const worktree of rows) {
      // The same scope the unread count applies: listed, on a shown host, not another device's.
      const pairings = scope.hiddenOtherDevicePairings
      if (
        !worktree.isArchived &&
        worktreeMatchesVisibleHost(worktree, scope.visibleHostIds, scope.repoMap, defaultHostId) &&
        !(pairings && isWorkspaceOwnedBySomeoneElse(worktree, pairings))
      ) {
        listedIds.add(worktree.id)
      }
    }
  }
  const live = getLiveAgentStatusByWorktreeId(
    state.agentStatusByPaneKey,
    state.tabsByWorktree,
    Date.now()
  )
  for (const [worktreeId, status] of live) {
    if (status === 'permission' && listedIds.has(worktreeId)) {
      return true
    }
  }
  return false
}

export function useBayNeedsAttention(modeId: string, enabled: boolean): boolean {
  const botListed = useBotListedWorktreeIdentities()
  return useAppStore((s) => enabled && selectBayNeedsAttention(s, modeId, botListed))
}
