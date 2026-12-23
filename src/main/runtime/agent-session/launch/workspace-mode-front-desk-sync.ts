import { AGENT_CHAT_PERMISSION_MODE_OPTION_ID } from '../../../../shared/agent-launch/permissions/agent-chat-permission-mode'
import { effectiveStructuredEndpointOptions } from '../../../../shared/agent-modes/agent-mode-routing-compiler'
import type {
  AgentModeEndpoint,
  AgentModeProfile,
  AgentModesGlobalSettings
} from '../../../../shared/agent-modes/agent-mode-types'
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { isBotGroupMemberSession } from '../../../../shared/bots/bot-group'
import { runKeyedSerializedOperation } from '../../../../shared/concurrency/keyed-serialized-operations'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { supportedStructuredSeedOptions } from '../installation/structured-agent-runtime-metadata'
import { agentSessionPinnedLaunchDirectory } from '../records/agent-session-record-launch-directory'
import type { OrchestrationDb } from '../../orchestration/db/orchestration-db'
import { isStructuredWorkerChat } from '../../orchestration/terminal-authority/structured-sessions/structured-worker-custody'
import { structuredWorkerIdentities } from '../../orchestration/terminal-authority/structured-sessions/structured-worker-identity'
import { resolveWorkspaceAgentModeForWorktree } from './workspace-agent-mode-instructions'

export type WorkspaceModeFrontDeskSyncHost = {
  readonly deps: {
    readonly store: {
      readonly listRecords: () => AgentSessionRecord[]
      readonly deletedChats: { readonly hasSession: (sessionId: string) => boolean }
      readonly isSessionUnreadable: (sessionId: string) => boolean
      readonly lineageRevision?: () => object
      readonly listClearedFrom?: (sessionId: string) => string[]
      readonly latestClearedFrom?: (sessionId: string) => string | null
    }
  }
  readonly mutations: {
    readonly applyLaunchOptionsBatch: (
      sessionIds: readonly string[],
      input: {
        provider: string
        options: Readonly<Record<string, string>>
        previousOptions?: Readonly<Record<string, string>>
      }
    ) => Promise<void>
  }
}

export type WorkspaceModeFrontDeskSyncDeps = {
  getHost: () => WorkspaceModeFrontDeskSyncHost | null
  getSettings: () => AgentModesGlobalSettings
  getRepos: () => readonly Pick<Repo, 'id' | 'path'>[]
  getExistingOrchestrationDb?: () => OrchestrationDb | null
  isBotHomeWorkspace?: (workspaceId: string) => boolean
}

const syncQueues = new Map<string, Promise<void>>()
const installedTokens = new WeakSet<object>()
const lastSyncedSettingsByHost = new WeakMap<object, AgentModesGlobalSettings>()

function cloneEndpoint(endpoint: AgentModeEndpoint): AgentModeEndpoint {
  return { ...endpoint }
}

function cloneModeProfile(mode: AgentModeProfile): AgentModeProfile {
  return {
    ...mode,
    frontDesk: cloneEndpoint(mode.frontDesk)
  }
}

export function snapshotAgentModeSettings(
  settings: AgentModesGlobalSettings | null | undefined
): AgentModesGlobalSettings {
  return {
    ...(settings?.agentModes
      ? {
          agentModes: {
            activeModeId: settings.agentModes.activeModeId,
            modes: settings.agentModes.modes.map(cloneModeProfile)
          }
        }
      : {}),
    ...(settings?.agentModeProjectBindings
      ? { agentModeProjectBindings: { ...settings.agentModeProjectBindings } }
      : {})
  }
}

/**
 * Overlays Front-Desk sub-model seed options onto global launch choices without leaking stale
 * model-specific keys (`fastMode`, `serviceTier`, `effort`) from a different default model.
 */
export function mergeModeFrontDeskSeedOptions(
  baseOptions: Record<string, string> | undefined,
  modeFrontDeskSeed: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (!modeFrontDeskSeed || Object.keys(modeFrontDeskSeed).length === 0) {
    return baseOptions
  }
  if (modeFrontDeskSeed.model) {
    return {
      ...(baseOptions?.[AGENT_CHAT_PERMISSION_MODE_OPTION_ID]
        ? {
            [AGENT_CHAT_PERMISSION_MODE_OPTION_ID]:
              baseOptions[AGENT_CHAT_PERMISSION_MODE_OPTION_ID]
          }
        : {}),
      ...modeFrontDeskSeed
    }
  }
  return { ...baseOptions, ...modeFrontDeskSeed }
}

function stableOptionsKey(options: Readonly<Record<string, string>> | undefined): string {
  if (!options) {
    return 'none'
  }
  const entries = Object.entries(options).sort(([a], [b]) => a.localeCompare(b))
  return JSON.stringify(entries)
}

function readExcludedWorkerSessionIds(db: OrchestrationDb | null | undefined): Set<string> {
  const excluded = new Set<string>()
  if (!db) {
    return excluded
  }
  try {
    const rows = db.db
      .prepare(
        'SELECT DISTINCT assignee_orca_session_id FROM dispatch_contexts WHERE assignee_orca_session_id IS NOT NULL'
      )
      .all()
    for (const row of rows) {
      const raw = row && typeof row === 'object' ? Object.values(row)[0] : null
      if (typeof raw === 'string' && raw.trim()) {
        const trimmed = raw.trim()
        excluded.add(trimmed)
        if (trimmed.startsWith('orca_session_id:')) {
          excluded.add(trimmed.slice('orca_session_id:'.length))
        }
      }
    }
  } catch {
    // Orchestration DB or table may not be initialized yet.
  }
  return excluded
}

function isExcludedWorkerRecord(
  record: AgentSessionRecord,
  rootSessionId: string,
  excludedIds: ReadonlySet<string>,
  db: OrchestrationDb | null | undefined
): boolean {
  if (
    structuredWorkerIdentities.getBySessionId(record.sessionId) !== null ||
    structuredWorkerIdentities.getBySessionId(rootSessionId) !== null
  ) {
    return true
  }
  if (
    excludedIds.has(record.sessionId) ||
    excludedIds.has(rootSessionId) ||
    excludedIds.has(`orca_session_id:${record.sessionId}`) ||
    excludedIds.has(`orca_session_id:${rootSessionId}`)
  ) {
    return true
  }
  if (!db) {
    return false
  }
  try {
    return isStructuredWorkerChat(db, record)
  } catch {
    return false
  }
}

type SyncGroup = {
  provider: string
  options: Record<string, string>
  previousOptions?: Record<string, string>
  sessionIds: string[]
}

function resolveClearRootSessionId(
  sessionId: string,
  latestClearedFrom?: (id: string) => string | null
): string {
  if (!latestClearedFrom) {
    return sessionId
  }
  let root = sessionId
  const visited = new Set<string>([root])
  let prior = latestClearedFrom(root)
  while (prior && !visited.has(prior)) {
    visited.add(prior)
    root = prior
    prior = latestClearedFrom(root)
  }
  return root
}

/**
 * Propagates updated Bay Formation Front-Desk sub-model/effort/ultracode choices to open and
 * at-rest human-facing Front-Desk structured sessions, skipping worker and bot-home chats.
 */
export function syncWorkspaceModeFrontDeskSessions(
  deps: WorkspaceModeFrontDeskSyncDeps,
  syncOptions?: { previousSettings?: AgentModesGlobalSettings | null }
): Promise<void> {
  return runKeyedSerializedOperation(syncQueues, 'workspace-mode-front-desk-sync', async () => {
    try {
      const host = deps.getHost()
      if (!host) {
        return
      }
      const settings = deps.getSettings()
      const repos = deps.getRepos()
      const previousSettings =
        syncOptions?.previousSettings !== undefined
          ? syncOptions.previousSettings
          : lastSyncedSettingsByHost.get(host)
      lastSyncedSettingsByHost.set(host, snapshotAgentModeSettings(settings))

      const db = deps.getExistingOrchestrationDb?.() ?? null
      const excludedWorkerSessionIds = readExcludedWorkerSessionIds(db)
      const { store } = host.deps
      const groups = new Map<string, SyncGroup>()

      for (const record of store.listRecords()) {
        if (
          store.deletedChats.hasSession(record.sessionId) ||
          store.isSessionUnreadable(record.sessionId)
        ) {
          continue
        }
        const rootSessionId = resolveClearRootSessionId(record.sessionId, store.latestClearedFrom)
        if (
          isBotGroupMemberSession(record.sessionId) ||
          isBotGroupMemberSession(rootSessionId) ||
          deps.isBotHomeWorkspace?.(record.location.workspaceId) === true
        ) {
          continue
        }
        if (isExcludedWorkerRecord(record, rootSessionId, excludedWorkerSessionIds, db)) {
          continue
        }

        const launchDir = agentSessionPinnedLaunchDirectory(record) ?? ''
        const mode = resolveWorkspaceAgentModeForWorktree(
          record.location.workspaceId,
          launchDir,
          settings,
          repos
        )
        if (!mode || record.provider !== mode.frontDesk.agent) {
          continue
        }

        const rawDesired = effectiveStructuredEndpointOptions(mode.frontDesk)
        const options = supportedStructuredSeedOptions(record.provider, rawDesired)
        const prevMode = previousSettings
          ? resolveWorkspaceAgentModeForWorktree(
              record.location.workspaceId,
              launchDir,
              previousSettings,
              repos
            )
          : null
        const prevSeed =
          prevMode && prevMode.frontDesk.agent === mode.frontDesk.agent
            ? supportedStructuredSeedOptions(
                record.provider,
                effectiveStructuredEndpointOptions(prevMode.frontDesk)
              )
            : undefined

        const hasPinnedModel = Boolean(mode.frontDesk.model.trim())
        const hasDesired = Boolean(hasPinnedModel || options.effort)
        const hadPrevious = Boolean(prevSeed && Object.keys(prevSeed).length > 0)
        if (!hasDesired && !hadPrevious) {
          continue
        }

        const previousOptions = prevSeed ?? (hasPinnedModel ? undefined : {})
        const groupKey = `${record.provider}\u0000${stableOptionsKey(options)}\u0000${stableOptionsKey(previousOptions)}`
        const existing = groups.get(groupKey)
        if (existing) {
          existing.sessionIds.push(record.sessionId)
        } else {
          groups.set(groupKey, {
            provider: record.provider,
            options,
            ...(previousOptions !== undefined ? { previousOptions } : {}),
            sessionIds: [record.sessionId]
          })
        }
      }

      for (const group of groups.values()) {
        await host.mutations.applyLaunchOptionsBatch(group.sessionIds, {
          provider: group.provider,
          options: group.options,
          ...(group.previousOptions !== undefined ? { previousOptions: group.previousOptions } : {})
        })
      }
    } catch (error: unknown) {
      console.warn('[agent-modes] could not sync updated Front-Desk options to open chats', error)
    }
  })
}

export function installWorkspaceModeFrontDeskSettingsSync(
  deps: WorkspaceModeFrontDeskSyncDeps & {
    dedupeToken: object
    subscribeSettingsChanged:
      | ((listener: (updates: Partial<GlobalSettings>) => void) => () => void)
      | undefined
  }
): void {
  if (!deps.subscribeSettingsChanged || installedTokens.has(deps.dedupeToken)) {
    return
  }
  installedTokens.add(deps.dedupeToken)
  let lastSettings = snapshotAgentModeSettings(deps.getSettings())
  deps.subscribeSettingsChanged((updates) => {
    const prev = lastSettings
    lastSettings = snapshotAgentModeSettings(deps.getSettings())
    if ('agentModes' in updates || 'agentModeProjectBindings' in updates) {
      void syncWorkspaceModeFrontDeskSessions(deps, { previousSettings: prev })
    }
  })
}
