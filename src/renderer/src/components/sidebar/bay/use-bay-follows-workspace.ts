import { useEffect } from 'react'
import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'
import { setActiveAgentMode } from '@/app-shell/chrome/SkyBarBaySwitch'
import { normalizeAgentModesSettings } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import { isFolderRepo } from '../../../../../shared/repository/repo-kind'
import { isRepoHiddenInMode } from './bay-filter'

/** The mode to switch to so the open workspace's project is listed (its own bound mode); null keeps the current one. */
function modeForActiveWorkspace(state: AppState): string | null {
  if (!state.activeWorktreeId) {
    return null
  }
  // Host-qualified lookup, so a remote workspace resolves to its own project.
  const worktree = findWorktreeById(state, state.activeWorktreeId)
  const repo = worktree ? state.repos.find((r) => r.id === worktree.repoId) : undefined
  if (!repo || isFolderRepo(repo)) {
    return null
  }
  const agentModes = normalizeAgentModesSettings(state.settings?.agentModes)
  const knownModeIds = new Set(agentModes.modes.map((mode) => mode.id))
  const bindings = state.settings?.agentModeProjectBindings
  // Hidden means bound to another existing mode, so switching there lists it and cannot bounce back.
  return isRepoHiddenInMode(repo.id, bindings, agentModes.activeModeId, knownModeIds)
    ? (bindings?.[repo.id] ?? null)
    : null
}

/** Whatever opens a workspace (sidebar, palette, notification, CLI, deep link), the bay follows it. */
export function useBayFollowsWorkspace(): void {
  useEffect(
    () =>
      useAppStore.subscribe((state, previous) => {
        if (
          state.activeWorktreeId === previous.activeWorktreeId &&
          state.activeWorkspaceExecutionHostId === previous.activeWorkspaceExecutionHostId
        ) {
          return
        }
        const modeId = modeForActiveWorkspace(state)
        if (modeId) {
          setActiveAgentMode(modeId)
        }
      }),
    []
  )
}
