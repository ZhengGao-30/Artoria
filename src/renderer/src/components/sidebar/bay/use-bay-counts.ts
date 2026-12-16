import { useMemo } from 'react'
import { useAppStore } from '@/store/index'
import { useAllWorktrees } from '@/store/slices/worktrees/listing/use-worktree-catalog'

export type BayCounts = { projects: number; trails: number }

/** Projects bound to the mode `modeId` (a built-in bay or a custom team) and their workspaces (star trails). */
export function useBayCounts(modeId: string | null): BayCounts {
  const repos = useAppStore((s) => s.repos)
  const bindings = useAppStore((s) => s.settings?.agentModeProjectBindings)
  const worktrees = useAllWorktrees()
  return useMemo(() => {
    if (!modeId) {
      return { projects: 0, trails: 0 }
    }
    const ids = new Set(
      repos.filter((repo) => bindings?.[repo.id] === modeId).map((repo) => repo.id)
    )
    return {
      projects: ids.size,
      trails: worktrees.filter((worktree) => ids.has(worktree.repoId)).length
    }
  }, [modeId, repos, bindings, worktrees])
}
