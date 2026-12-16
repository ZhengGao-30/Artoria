import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type { GitStatusEntry } from '../../../../../shared/git/status/git-status-types'

const EMPTY_STATUS: readonly GitStatusEntry[] = []

/** The agent on duty in the active workspace: the one working there now, else the one whose status
 *  moved last. Null when no agent has reported in this workspace. */
export function useDutyDeskAgent(): AgentStatusEntry | null {
  return useAppStore(
    useShallow((s) => {
      const worktreeId = s.activeWorktreeId
      if (!worktreeId) {
        return null
      }
      let best: AgentStatusEntry | null = null
      for (const entry of s.agentStatusByPaneKey?.values() ?? []) {
        if (entry.worktreeId !== worktreeId) {
          continue
        }
        const working = entry.state === 'working'
        const bestWorking = best?.state === 'working'
        if (
          !best ||
          (working && !bestWorking) ||
          (working === bestWorking && entry.updatedAt > best.updatedAt)
        ) {
          best = entry
        }
      }
      return best
    })
  )
}

export type DutyDeskChange = { path: string; added?: number; removed?: number }

/** The active workspace's uncommitted files, staged and unstaged folded into one row per path. */
export function useDutyDeskChanges(): DutyDeskChange[] {
  const entries = useAppStore((s) =>
    s.activeWorktreeId ? (s.gitStatusByWorktree[s.activeWorktreeId] ?? EMPTY_STATUS) : EMPTY_STATUS
  )
  const byPath = new Map<string, DutyDeskChange>()
  for (const entry of entries) {
    const current = byPath.get(entry.path) ?? { path: entry.path }
    if (entry.added !== undefined) {
      current.added = (current.added ?? 0) + entry.added
    }
    if (entry.removed !== undefined) {
      current.removed = (current.removed ?? 0) + entry.removed
    }
    byPath.set(entry.path, current)
  }
  return [...byPath.values()]
}
