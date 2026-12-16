import React from 'react'
import { useAppStore } from '@/store/index'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { selectStatusBarShown } from './status-bar-shown'

// Lazy like the status bar itself, so the list footer never loads the usage controller up front.
const SidebarUsageArea = lazyWithRetry(() => import('./SidebarUsageArea'), {
  reloadKey: 'sidebar-usage-area'
})

/** The status bar's account usage chips, beside Settings while the bar itself is hidden (never both at once). */
export function SidebarUsageIndicator(): React.JSX.Element | null {
  const statusBarShown = useAppStore(selectStatusBarShown)
  if (statusBarShown) {
    return null
  }
  return (
    <div className="flex min-w-0 flex-1 items-center text-muted-foreground" data-sidebar-usage="">
      <React.Suspense fallback={null}>
        <SidebarUsageArea />
      </React.Suspense>
    </div>
  )
}
