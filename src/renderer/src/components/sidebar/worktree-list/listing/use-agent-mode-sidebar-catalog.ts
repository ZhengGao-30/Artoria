import { useMemo } from 'react'
import { useAppStore } from '@/store/index'
import { useRepoMap } from '@/store/repos/use-repository-catalog'
import { EMPTY_PROJECT_GROUPS } from '../viewport/viewport-props'
import { normalizeAgentModesSettings } from '../../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type {
  AgentModeProfile,
  AgentModesSettings
} from '../../../../../../shared/agent-modes/agent-mode-types'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { activeBay, reposForMode, type Bay } from '../../bay/bay-filter'

/** The normalized agent modes; raw settings in the selector, since normalizing on every store write adds up. */
function useNormalizedAgentModes(): AgentModesSettings {
  const rawModes = useAppStore((s) => s.settings?.agentModes)
  return useMemo(() => normalizeAgentModesSettings(rawModes), [rawModes])
}

/** The active built-in bay (科研 / 工程), or null while a custom mode is active. */
export function useActiveBay(): Bay | null {
  const rawModes = useAppStore((s) => s.settings?.agentModes)
  return useMemo(() => activeBay(normalizeAgentModesSettings(rawModes).activeModeId), [rawModes])
}

/** The active custom mode, or null while a built-in bay is active. */
export function useActiveCustomMode(): AgentModeProfile | null {
  const agentModes = useNormalizedAgentModes()
  return useMemo(
    () =>
      activeBay(agentModes.activeModeId) === null
        ? (agentModes.modes.find((mode) => mode.id === agentModes.activeModeId) ?? null)
        : null,
    [agentModes]
  )
}

/**
 * The sidebar's repos and groups. A built-in bay lists its own projects (in their own groups) plus every unbound
 * project; the other bay's projects wait behind the other-bay row. A custom mode lists its own and unbound projects;
 * every other mode's projects are one SkyBar switch away.
 */
export function useAgentModeSidebarCatalog(): {
  repos: readonly Repo[]
  repoMap: Map<string, Repo>
  projectGroups: readonly ProjectGroup[]
} {
  const storeRepos = useAppStore((s) => s.repos)
  const storeRepoMap = useRepoMap()
  const storeProjectGroups = useAppStore((s) => s.projectGroups ?? EMPTY_PROJECT_GROUPS)
  const bindings = useAppStore((s) => s.settings?.agentModeProjectBindings)
  const agentModes = useNormalizedAgentModes()
  const knownModeIds = useMemo(() => new Set(agentModes.modes.map((mode) => mode.id)), [agentModes])
  const repos = useMemo(
    () => reposForMode(storeRepos, bindings, agentModes.activeModeId, knownModeIds),
    [storeRepos, bindings, agentModes.activeModeId, knownModeIds]
  )
  return useMemo(
    () => ({ repos, repoMap: storeRepoMap, projectGroups: storeProjectGroups }),
    [repos, storeRepoMap, storeProjectGroups]
  )
}
