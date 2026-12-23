import { useCallback, useEffect, useState } from 'react'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import { useAppStore } from '@/store/index'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'

export type MobileDeckOverrideMode = 'auto-mobile' | 'force-desktop'
export type MobileDeckTab = 'chat' | 'duty' | 'terminal' | 'workspaces'

const OVERRIDE_STORAGE_KEY = 'artoria.web.mobileDeckOverride'
const MOBILE_MEDIA_QUERY = '(max-width: 767px)'

function readSavedOverrideMode(): MobileDeckOverrideMode {
  try {
    const raw = window.localStorage.getItem(OVERRIDE_STORAGE_KEY)
    return raw === 'force-desktop' ? 'force-desktop' : 'auto-mobile'
  } catch {
    return 'auto-mobile'
  }
}

function saveOverrideMode(mode: MobileDeckOverrideMode): void {
  try {
    window.localStorage.setItem(OVERRIDE_STORAGE_KEY, mode)
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

function isChatUnifiedTab(tab: Tab): boolean {
  return (
    tab.contentType === 'agent-session' || tab.contentType === 'room' || tab.viewMode === 'chat'
  )
}

function isShellTerminalUnifiedTab(tab: Tab): boolean {
  return tab.contentType === 'terminal' && tab.viewMode !== 'chat'
}

export function ensureWorkspaceSurfaceForMobileTab(tab: MobileDeckTab): void {
  if (tab !== 'chat' && tab !== 'terminal') {
    return
  }
  const state = useAppStore.getState()
  if (state.activeView === 'settings') {
    state.closeSettingsPage()
  } else if (state.activeView === 'mobile') {
    state.closeMobilePage()
  }

  const worktreeId = state.activeWorktreeId
  if (!worktreeId) {
    return
  }
  const unifiedTabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  if (unifiedTabs.length === 0) {
    return
  }

  const activeGroupId = state.activeGroupIdByWorktree[worktreeId]
  const activeGroup =
    (state.groupsByWorktree[worktreeId] ?? []).find((group) => group.id === activeGroupId) ?? null
  const currentTab =
    (activeGroup?.activeTabId
      ? unifiedTabs.find((candidate) => candidate.id === activeGroup.activeTabId)
      : null) ?? null

  if (tab === 'chat') {
    if (currentTab && isChatUnifiedTab(currentTab)) {
      return
    }
    const bestChat = [...unifiedTabs]
      .filter(isChatUnifiedTab)
      .sort((a, b) => (b.lastFocusedAt ?? b.createdAt) - (a.lastFocusedAt ?? a.createdAt))[0]
    if (bestChat) {
      state.activateTab?.(bestChat.id, { worktreeId })
    }
    return
  }

  if (currentTab && isShellTerminalUnifiedTab(currentTab)) {
    return
  }
  const bestTerm = [...unifiedTabs]
    .filter(isShellTerminalUnifiedTab)
    .sort((a, b) => (b.lastFocusedAt ?? b.createdAt) - (a.lastFocusedAt ?? a.createdAt))[0]
  if (bestTerm) {
    state.activateTab?.(bestTerm.id, { worktreeId })
  }
}

export function useMobileWebDeckMode(): {
  isWebMobileViewport: boolean
  isMobileDeckActive: boolean
  isForceDesktopOnMobile: boolean
  overrideMode: MobileDeckOverrideMode
  setOverrideMode: (mode: MobileDeckOverrideMode) => void
  activeTab: MobileDeckTab
  setActiveTab: (tab: MobileDeckTab) => void
} {
  const isWebClient = isPairedWebClientWindow()
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (!isWebClient || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false
    }
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches
  })
  const [overrideMode, setOverrideModeState] = useState<MobileDeckOverrideMode>(() =>
    isWebClient && typeof window !== 'undefined' ? readSavedOverrideMode() : 'auto-mobile'
  )
  const [activeTab, setActiveTabState] = useState<MobileDeckTab>('chat')

  useEffect(() => {
    if (!isWebClient || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const mql = window.matchMedia(MOBILE_MEDIA_QUERY)
    const onChange = (event: MediaQueryListEvent): void => {
      setIsMobileViewport(event.matches)
    }
    setIsMobileViewport(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [isWebClient])

  const setOverrideMode = useCallback((next: MobileDeckOverrideMode) => {
    setOverrideModeState(next)
    saveOverrideMode(next)
  }, [])

  const setActiveTab = useCallback((next: MobileDeckTab) => {
    setActiveTabState(next)
    ensureWorkspaceSurfaceForMobileTab(next)
  }, [])

  const isWebMobileViewport = isWebClient && isMobileViewport
  return {
    isWebMobileViewport,
    isMobileDeckActive: isWebMobileViewport && overrideMode === 'auto-mobile',
    isForceDesktopOnMobile: isWebMobileViewport && overrideMode === 'force-desktop',
    overrideMode,
    setOverrideMode,
    activeTab,
    setActiveTab
  }
}
