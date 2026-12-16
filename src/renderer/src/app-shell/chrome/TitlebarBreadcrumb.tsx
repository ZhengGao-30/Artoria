import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'

const SEPARATOR = '\u0000'

// One primitive string so the title bar re-renders only when the visible names change.
function selectBreadcrumb(state: AppState): string {
  if (!state.activeWorktreeId) {
    return ''
  }
  const worktree = findWorktreeById(state, state.activeWorktreeId)
  if (!worktree) {
    return ''
  }
  const repo = state.repos.find((candidate) => candidate.id === worktree.repoId)
  const workspaceName = worktree.displayName || worktree.path.split(/[/\\]/).findLast(Boolean) || ''
  return `${repo?.displayName ?? ''}${SEPARATOR}${workspaceName}`
}

/**
 * `project / workspace` of the active workspace; folder workspaces without a project show only their name.
 * Compact (the sidebar-width header) shows just the workspace, with the full path in the tooltip.
 */
export function TitlebarBreadcrumb({
  compact = false
}: {
  compact?: boolean
}): React.JSX.Element | null {
  const value = useAppStore(selectBreadcrumb)
  if (!value) {
    return null
  }
  const [project, workspace] = value.split(SEPARATOR)
  return (
    <div
      data-titlebar-breadcrumb=""
      className="flex min-w-0 max-w-[22rem] items-center gap-1.5 truncate pl-1 text-[13px] select-none"
      title={project ? `${project} / ${workspace}` : workspace}
    >
      {project && !compact ? (
        <>
          <span className="min-w-8 shrink-[4] truncate text-muted-foreground">{project}</span>
          <span className="shrink-0 text-muted-foreground/60" aria-hidden>
            /
          </span>
        </>
      ) : null}
      <span className="min-w-0 truncate text-foreground/90">{workspace}</span>
    </div>
  )
}
