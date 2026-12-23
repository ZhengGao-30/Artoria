import { afterEach, describe, expect, it, vi } from 'vitest'
import { AGENT_CHAT_PERMISSION_MODE_OPTION_ID } from '../../../../shared/agent-launch/permissions/agent-chat-permission-mode'
import { createDefaultAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-presets'
import type {
  AgentModeEndpoint,
  AgentModesGlobalSettings
} from '../../../../shared/agent-modes/agent-mode-types'
import {
  AGENT_SESSION_RECORD_SCHEMA_VERSION,
  type AgentSessionRecord
} from '../../../../shared/agent-session/lifecycle/agent-session-record'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { OrchestrationDb } from '../../orchestration/db/orchestration-db'
import { structuredWorkerIdentities } from '../../orchestration/terminal-authority/structured-sessions/structured-worker-identity'
import {
  installWorkspaceModeFrontDeskSettingsSync,
  mergeModeFrontDeskSeedOptions,
  syncWorkspaceModeFrontDeskSessions,
  type WorkspaceModeFrontDeskSyncHost
} from './workspace-mode-front-desk-sync'

const REPOS = [{ id: 'repo-1', path: 'C:\\work\\artoria' }] as const
const WORKSPACE_ID = 'repo-1::C:\\work\\artoria'
const BOT_HOME_WORKSPACE_ID = 'folder:bot-home-1'

afterEach(() => {
  vi.restoreAllMocks()
})

function makeRecord(input: {
  sessionId: string
  provider: string
  workspaceId?: string
  launchDirectory?: string
}): AgentSessionRecord {
  return {
    schemaVersion: AGENT_SESSION_RECORD_SCHEMA_VERSION,
    sessionId: input.sessionId,
    location: {
      executionHostId: 'local',
      wslDistro: null,
      workspaceId: input.workspaceId ?? WORKSPACE_ID,
      workspaceKind: 'git-worktree'
    },
    provider: input.provider,
    providerHandleChain: [],
    accountHome: { variable: 'AGY_HOME', path: 'C:\\Users\\test\\.agy' },
    ...(input.launchDirectory ? { launchDirectory: input.launchDirectory } : {}),
    lease: {
      sessionId: input.sessionId,
      runtimeKind: 'native',
      runtimeFence: 1,
      handoffStage: null,
      provenHandleLinkId: null,
      ownerProcess: null,
      reservedSpawnToken: null,
      leaseDeadlineAt: 0,
      lastRenewedAt: 0,
      handoffOperationId: null,
      claimKeyId: 'claim-1',
      claimStatus: 'released',
      unreconciled: false,
      deathEvidence: null
    },
    createdAt: 1_000,
    updatedAt: 1_000
  }
}

function settingsWithFrontDesk(frontDesk: AgentModeEndpoint): AgentModesGlobalSettings {
  const defaults = createDefaultAgentModesSettings()
  return {
    agentModes: {
      activeModeId: 'research',
      modes: defaults.modes.map((mode) => (mode.id === 'research' ? { ...mode, frontDesk } : mode))
    },
    agentModeProjectBindings: {
      'repo-1': 'research'
    }
  }
}

function createMockHost(
  records: AgentSessionRecord[],
  options?: { deleted?: string[]; unreadable?: string[] }
) {
  const deleted = new Set(options?.deleted ?? [])
  const unreadable = new Set(options?.unreadable ?? [])
  const applyLaunchOptionsBatch = vi.fn().mockResolvedValue(undefined)
  const host: WorkspaceModeFrontDeskSyncHost = {
    deps: {
      store: {
        listRecords: () => records,
        deletedChats: { hasSession: (id) => deleted.has(id) },
        isSessionUnreadable: (id) => unreadable.has(id)
      }
    },
    mutations: {
      applyLaunchOptionsBatch
    }
  }
  return { host, applyLaunchOptionsBatch }
}

describe('syncWorkspaceModeFrontDeskSessions', () => {
  it('propagates Front-Desk sub-model changes to open human Front-Desk chats while skipping workers and bot homes', async () => {
    const frontSessionId = 'orca_session_id:11111111-1111-4111-8111-111111111111'
    const workerIdentityId = 'orca_session_id:22222222-2222-4222-8222-222222222222'
    const dbWorkerId = 'orca_session_id:33333333-3333-4333-8333-333333333333'
    const botHomeSessionId = 'orca_session_id:44444444-4444-4444-8444-444444444444'
    const otherProviderId = 'orca_session_id:55555555-5555-4555-8555-555555555555'

    vi.spyOn(structuredWorkerIdentities, 'getBySessionId').mockImplementation((id) =>
      id === workerIdentityId
        ? {
            handle: 'structured-worker:test',
            sessionId: workerIdentityId,
            agent: 'antigravity',
            paneKey: 'tab:leaf',
            processIncarnation: `structured-worker:${workerIdentityId}`,
            worktreeId: WORKSPACE_ID,
            hostScope: { kind: 'local', hostId: 'local' }
          }
        : null
    )

    const { host, applyLaunchOptionsBatch } = createMockHost([
      makeRecord({ sessionId: frontSessionId, provider: 'antigravity' }),
      makeRecord({ sessionId: workerIdentityId, provider: 'antigravity' }),
      makeRecord({ sessionId: dbWorkerId, provider: 'antigravity' }),
      makeRecord({
        sessionId: botHomeSessionId,
        provider: 'antigravity',
        workspaceId: BOT_HOME_WORKSPACE_ID
      }),
      makeRecord({ sessionId: otherProviderId, provider: 'claude' })
    ])

    const mockDb = {
      db: {
        prepare: (sql: string) => ({
          all: () =>
            sql.includes('assignee_orca_session_id')
              ? [{ assignee_orca_session_id: dbWorkerId }]
              : [],
          get: () => undefined
        })
      },
      hasRecordedStructuredWorkerSession: () => false
    }

    const prevSettings = settingsWithFrontDesk({
      agent: 'antigravity',
      model: 'gemini-4-neon',
      effort: 'xhigh',
      ultracode: true
    })
    let currentSettings = settingsWithFrontDesk({
      agent: 'antigravity',
      model: 'gemini-4-carbon',
      effort: 'xhigh',
      ultracode: true
    })

    await syncWorkspaceModeFrontDeskSessions(
      {
        getHost: () => host,
        getSettings: () => currentSettings,
        getRepos: () => REPOS,
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: narrow SQLite stub for unit test.
        getExistingOrchestrationDb: () => mockDb as unknown as OrchestrationDb,
        isBotHomeWorkspace: (wsId) => wsId === BOT_HOME_WORKSPACE_ID
      },
      { previousSettings: prevSettings }
    )

    expect(applyLaunchOptionsBatch).toHaveBeenCalledTimes(1)
    expect(applyLaunchOptionsBatch).toHaveBeenCalledWith([frontSessionId], {
      provider: 'antigravity',
      options: { model: 'gemini-4-carbon', effort: 'xhigh' },
      previousOptions: { model: 'gemini-4-neon', effort: 'xhigh' }
    })

    // Clearing frontDesk.model back to '' passes previousOptions with the old pinned model so it clears cleanly.
    applyLaunchOptionsBatch.mockClear()
    currentSettings = settingsWithFrontDesk({
      agent: 'antigravity',
      model: '',
      effort: 'xhigh',
      ultracode: true
    })

    await syncWorkspaceModeFrontDeskSessions({
      getHost: () => host,
      getSettings: () => currentSettings,
      getRepos: () => REPOS,
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: narrow SQLite stub for unit test.
      getExistingOrchestrationDb: () => mockDb as unknown as OrchestrationDb,
      isBotHomeWorkspace: (wsId) => wsId === BOT_HOME_WORKSPACE_ID
    })

    expect(applyLaunchOptionsBatch).toHaveBeenCalledTimes(1)
    expect(applyLaunchOptionsBatch).toHaveBeenCalledWith([frontSessionId], {
      provider: 'antigravity',
      options: { effort: 'xhigh' },
      previousOptions: { model: 'gemini-4-carbon', effort: 'xhigh' }
    })
  })

  it('syncs Claude Opus 5.6 + ultracode through installWorkspaceModeFrontDeskSettingsSync on settings updates', async () => {
    const claudeFrontId = 'orca_session_id:66666666-6666-4666-8666-666666666666'
    const { host, applyLaunchOptionsBatch } = createMockHost([
      makeRecord({ sessionId: claudeFrontId, provider: 'claude' })
    ])

    let settings = settingsWithFrontDesk({
      agent: 'claude',
      model: 'claude-opus-5-5',
      effort: 'high',
      ultracode: false
    })
    const listeners = new Set<(updates: Partial<GlobalSettings>) => void>()
    const dedupeToken = {}

    installWorkspaceModeFrontDeskSettingsSync({
      dedupeToken,
      subscribeSettingsChanged: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      getHost: () => host,
      getSettings: () => settings,
      getRepos: () => REPOS
    })

    // Unrelated setting changes do not trigger a batch sync.
    for (const listener of listeners) {
      listener({ theme: 'dark' })
    }
    await Promise.resolve()
    expect(applyLaunchOptionsBatch).not.toHaveBeenCalled()

    // Updating agentModes triggers live Front-Desk sync with previousOptions captured before update.
    settings = settingsWithFrontDesk({
      agent: 'claude',
      model: 'claude-opus-5-6',
      effort: 'xhigh',
      ultracode: true
    })
    for (const listener of listeners) {
      listener({ agentModes: settings.agentModes })
    }
    await vi.waitFor(() => {
      expect(applyLaunchOptionsBatch).toHaveBeenCalledTimes(1)
    })
    expect(applyLaunchOptionsBatch).toHaveBeenCalledWith([claudeFrontId], {
      provider: 'claude',
      options: { model: 'claude-opus-5-6', effort: 'ultracode' },
      previousOptions: { model: 'claude-opus-5-5', effort: 'high' }
    })
  })
})

describe('mergeModeFrontDeskSeedOptions', () => {
  it('strips stale model-specific baseOptions when modeFrontDeskSeed locks an explicit model', () => {
    const baseOptions = {
      [AGENT_CHAT_PERMISSION_MODE_OPTION_ID]: 'auto',
      model: 'gemini-4-neon',
      effort: 'low',
      fastMode: 'on',
      serviceTier: 'fast'
    }
    expect(
      mergeModeFrontDeskSeedOptions(baseOptions, {
        model: 'gemini-4-carbon',
        effort: 'xhigh'
      })
    ).toEqual({
      [AGENT_CHAT_PERMISSION_MODE_OPTION_ID]: 'auto',
      model: 'gemini-4-carbon',
      effort: 'xhigh'
    })

    // When Front-Desk leaves sub-model on Auto (empty model), preserve base model while applying effort.
    expect(mergeModeFrontDeskSeedOptions(baseOptions, { effort: 'xhigh' })).toEqual({
      ...baseOptions,
      effort: 'xhigh'
    })
  })
})
