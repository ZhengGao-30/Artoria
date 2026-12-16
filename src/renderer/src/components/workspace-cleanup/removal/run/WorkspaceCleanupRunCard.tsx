import React, { Suspense } from 'react'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { useAppStore } from '@/store'
import { selectStatusBarShown } from '@/components/status-bar/status-bar-shown'
import { useWorkspaceCleanupRunStore } from './workspace-cleanup-run-store'

const LazyWorkspaceCleanupRunCardContent = lazyWithRetry(
  () =>
    import('./WorkspaceCleanupRunCardContent').then((module) => ({
      default: module.WorkspaceCleanupRunCardContent
    })),
  { reloadKey: 'workspace-cleanup-run-card-content' }
)

/** Bottom-right card for a delete that outlives its dialog; stays until minimized or dismissed. */
export function WorkspaceCleanupRunCard(): React.JSX.Element | null {
  const run = useWorkspaceCleanupRunStore((s) => s.run)
  const minimized = useWorkspaceCleanupRunStore((s) => s.minimized)
  const dialogOpen = useAppStore((s) => s.activeModal === 'workspace-cleanup')
  const statusBarShown = useAppStore(selectStatusBarShown)
  const dismissRun = useWorkspaceCleanupRunStore((s) => s.dismissRun)
  const setMinimized = useWorkspaceCleanupRunStore((s) => s.setMinimized)
  // The dialog already shows this run, and minimizing moves it to the status bar only when the bar renders.
  if (run === null || dialogOpen || (minimized && statusBarShown)) {
    return null
  }
  return (
    <Suspense fallback={null}>
      <LazyWorkspaceCleanupRunCardContent
        run={run}
        onDismiss={() => dismissRun(run.id)}
        onMinimize={statusBarShown ? () => setMinimized(true) : undefined}
      />
    </Suspense>
  )
}
