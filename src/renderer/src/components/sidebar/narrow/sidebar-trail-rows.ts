import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { HostSectionRow } from '../../../../../shared/sidebar-list/hosts/host-section-rows'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { getWorktreeExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { ProjectGroup } from '../../../../../shared/project/groups/project-group-types'
import { getWorktreeHostIdentity } from '../../../../../shared/worktree/host-qualified-identity'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { getFolderWorkspaceHostIdentity } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import { getFolderWorkspaceHostId } from '../../../../../shared/folder-workspaces/folder-workspace-host-id'

/** One workspace row of the star map, as the narrow strip shows it. */
export type SidebarTrail = {
  /** Host-scoped, so same-id twins on two hosts stay two trails. */
  key: string
  workspaceId: string
  executionHostId: ExecutionHostId
  name: string
  unread: boolean
}

/** The workspace rows the full sidebar renders, in its order, with its filters (bay, hosts, bots, hidden projects). */
export function trailsFromSidebarRows(
  rows: readonly HostSectionRow[],
  defaultHostId: ExecutionHostId,
  projectGroups: readonly ProjectGroup[]
): SidebarTrail[] {
  const trails: SidebarTrail[] = []
  for (const row of rows) {
    if (row.type === 'item') {
      trails.push({
        key: getWorktreeHostIdentity(row.worktree),
        workspaceId: row.worktree.id,
        executionHostId: getWorktreeExecutionHostId(row.worktree, row.repo, defaultHostId),
        name: row.worktree.displayName,
        unread: row.worktree.isUnread
      })
    } else if (row.type === 'folder-workspace') {
      const folder = row.folderWorkspace
      trails.push({
        key: getFolderWorkspaceHostIdentity(folder),
        workspaceId: folderWorkspaceKey(folder.id),
        executionHostId: getFolderWorkspaceHostId(folder, projectGroups),
        name: folder.name,
        unread: folder.isUnread
      })
    }
  }
  return trails
}

// The sidebar list publishes its rows here; the narrow strip (rendered beside it) reads them.
const EMPTY: readonly SidebarTrail[] = []
let published: readonly SidebarTrail[] = EMPTY
const listeners = new Set<() => void>()

function publish(next: readonly SidebarTrail[]): void {
  published = next
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function usePublishSidebarTrails(
  rows: readonly HostSectionRow[],
  defaultHostId: ExecutionHostId,
  projectGroups: readonly ProjectGroup[]
): void {
  const trails = useMemo(
    () => trailsFromSidebarRows(rows, defaultHostId, projectGroups),
    [rows, defaultHostId, projectGroups]
  )
  useEffect(() => {
    publish(trails)
    return () => publish(EMPTY)
  }, [trails])
}

export function useSidebarTrails(): readonly SidebarTrail[] {
  return useSyncExternalStore(
    subscribe,
    () => published,
    () => EMPTY
  )
}
