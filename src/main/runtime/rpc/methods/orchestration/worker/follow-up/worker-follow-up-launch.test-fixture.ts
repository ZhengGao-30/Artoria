// A runtime that starts, releases and resumes real worker rows, recording what each resumed terminal is given.
import { expect, vi } from 'vitest'
import '../../../../../orchestration/db/contract-constants'
import '../../../../../orchestration/db/messages/mailbox-routing-page'
import '../../../../../orchestration/db/dispatch-row-writer'
import '../../../../../orchestration/db/attempt-outcome-projection'
import { buildAgentStartupPlan } from '../../../../../../../shared/agent-launch/startup/tui-agent-startup'
import type { TuiAgent } from '../../../../../../../shared/agent-launch/catalog/tui-agent'
import { buildSleepingAgentLaunchConfig } from '../../../../../../../shared/agent-session/lifecycle/resume/sleeping-agent-launch-config'
import type { WorkerTerminalHostScope } from '../../../../../../../shared/orchestration/workers/worker-terminal-host-scope'
import { recordWorkerResumeSession } from '../../../../../orchestration/db/dispatch-context/worker-follow-up-lineage'
import {
  coordinatorPaneKey,
  createWorkerReleaseFixture,
  isStartReceipt
} from '../release/worker-release.test-fixture'

export function createFollowUpLaunchFixture(
  platform: NodeJS.Platform = 'linux',
  hostScope: WorkerTerminalHostScope = { kind: 'local', hostId: 'local' }
) {
  const base = createWorkerReleaseFixture()
  const { db, runtime, activeRunId, call } = base
  let seq = 0
  const resumedCommands: string[] = []
  const resumedEnvs: Record<string, string>[] = []
  const ptyIdByHandle = new Map<string, string>()
  const exitListeners = new Map<string, () => void>()

  // Supply a minimal terminal-mode store and protected resume hooks so real resolveMobileSessionResumeCommand builds real resume commands.
  Object.assign(runtime, {
    store: {
      getSettings: () => ({
        agentCmdOverrides: {},
        disabledTuiAgents: [],
        nativeChatProviders: { claude: false, codex: false, opencode: false },
        nativeChatResumeWorkOnRestart: true
      }),
      getWorkspaceSession: () => undefined
    },
    subscribeToPtyExit: (ptyId: string, onExit: () => void) => {
      exitListeners.set(ptyId, onExit)
      return () => {
        exitListeners.delete(ptyId)
      }
    },
    resolveTerminalWorkspaceLaunchScope: async () => ({
      id: 'repo::worktree',
      path: '/work/repo',
      connectionId: null,
      repo: null,
      folderWorkspace: null
    }),
    resolveAgentLaunchRuntime: () => ({
      platform,
      pty: { shellOverride: null, terminalWindowsWslDistro: null }
    }),
    createRuntimeOwnedMobileSessionTerminal: async (
      _worktreeId: string,
      _activate: boolean,
      _presentation: unknown,
      opts: {
        command?: string
        env?: Record<string, string>
        identity: { tabId: string; leafId: string }
        onPtySpawnDispatched?: () => void
        onPtyCreated?: (ptyId: string) => void
      }
    ) => {
      seq += 1
      const handle = `term_worker_${seq}`
      const ptyId = `pty-resumed-${seq}`
      opts.onPtySpawnDispatched?.()
      opts.onPtyCreated?.(ptyId)
      ptyIdByHandle.set(handle, ptyId)
      if (opts.command) {
        resumedCommands.push(opts.command)
      }
      resumedEnvs.push(opts.env ?? {})
      return {
        tab: {
          status: 'ready',
          ptyId,
          terminal: handle,
          parentTabId: opts.identity.tabId,
          leafId: opts.identity.leafId
        }
      }
    }
  })
  vi.spyOn(runtime, 'closeTerminal').mockImplementation(async (handle) => {
    const ptyId = ptyIdByHandle.get(handle)
    if (ptyId) {
      exitListeners.get(ptyId)?.()
      ptyIdByHandle.delete(handle)
    }
    return { handle, tabId: 'tab-worker', ptyKilled: true }
  })

  vi.spyOn(runtime, 'createTerminal').mockImplementation(async (_target, options) => {
    seq += 1
    return {
      handle: `term_worker_${seq}`,
      worktreeId: 'repo::worktree',
      title: options?.title ?? 'worker'
    }
  })
  vi.spyOn(runtime, 'getTerminalPaneKey').mockImplementation((handle) => {
    if (handle === 'term_coord') {
      return coordinatorPaneKey
    }
    const match = /^term_worker_(\d+)$/.exec(handle)
    return match
      ? `tab_worker_${match[1]}:00000000-0000-4000-8000-${match[1].padStart(12, '0')}`
      : null
  })
  vi.spyOn(runtime, 'getTerminalProcessIncarnation').mockImplementation((handle) => {
    const match = /^term_worker_(\d+)$/.exec(handle)
    return match ? `pty-worker-${match[1]}:11111111-1111-4111-8111-111111111111` : null
  })
  vi.spyOn(runtime, 'getOrchestrationDispatchAuthority').mockImplementation((handle) => {
    const paneKey = runtime.getTerminalPaneKey(handle)
    const processIncarnation = runtime.getTerminalProcessIncarnation(handle)
    if (!paneKey || !processIncarnation || handle === 'term_coord') {
      return null
    }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: worker start reads only these authority fields.
    return {
      terminalHandle: handle,
      paneKey,
      processIncarnation,
      hostScope
    } as never
  })
  vi.spyOn(runtime, 'waitForFreshWorkerComposer').mockImplementation(async (handle) => ({
    handle,
    condition: 'tui-idle',
    satisfied: true,
    status: 'running',
    exitCode: null
  }))
  vi.spyOn(runtime, 'resolveOrchestrationAgentLauncher').mockImplementation((selector) =>
    selector === 'opencode' ? 'opencode' : undefined
  )

  async function startFinishedWorker(
    launch: { agent: TuiAgent; model?: string; effort?: string },
    resume?: {
      sessionId: string
      agent?: TuiAgent
      hookEffort?: string
      transcriptPath?: string
      /** The worker still works when the app quits. */
      unfinished?: true
    }
  ): Promise<{ taskId: string; dispatchId: string }> {
    const task = db.createTask({ spec: 'initial worker task', runId: activeRunId })
    const started = await call('orchestration.workerStart', {
      task: task.id,
      from: 'term_coord',
      ...launch
    })
    if (!isStartReceipt(started)) {
      throw new Error('expected worker-start receipt')
    }
    if (started.state !== 'ready') {
      throw new Error(`expected ready start, got ${JSON.stringify(started)}`)
    }
    if (!resume?.unfinished) {
      expect(
        db.settleWorkerReport({
          taskId: task.id,
          dispatchId: started.dispatchId,
          outcome: 'succeeded',
          result: 'done'
        }).action
      ).toBe('settled')
    }
    if (resume) {
      const resource = db.getWorkerTerminalResourceByOwner(started.dispatchId)!
      const resumeAgent = resume.agent ?? launch.agent
      const plan = buildAgentStartupPlan({
        agent: launch.agent,
        prompt: '',
        allowEmptyPromptLaunch: true,
        cmdOverrides: {},
        platform: 'linux',
        shell: 'posix',
        ...(launch.model
          ? {
              sessionOptions: {
                model: launch.model,
                ...(launch.effort ? { effort: launch.effort } : {})
              },
              sessionOptionsOverrideAgentArgs: true
            }
          : {})
      })
      recordWorkerResumeSession(db, resource.id, {
        paneKey: resource.pane_key!,
        processIncarnation: resource.process_incarnation!,
        connectionId: null,
        agent: resumeAgent,
        providerSession: {
          key: 'session_id',
          id: resume.sessionId,
          ...(resume.transcriptPath ? { transcriptPath: resume.transcriptPath } : {}),
          ...(resume.hookEffort ? { effort: resume.hookEffort } : {})
        },
        launchConfig:
          resumeAgent === launch.agent && plan
            ? buildSleepingAgentLaunchConfig(plan.launchConfig)
            : undefined,
        observedAt: 0
      })
    }
    if (!resume?.unfinished) {
      await expect(
        call('orchestration.workerRelease', { dispatch: started.dispatchId })
      ).resolves.toMatchObject({ state: 'released' })
    }
    return { taskId: task.id, dispatchId: started.dispatchId }
  }

  function sendFollowUp(dispatchId: string, body = 'Second round') {
    return call('orchestration.send', {
      from: 'term_coord',
      to: `dispatch:${dispatchId}`,
      subject: 'Follow-up',
      body
    })
  }

  return {
    db,
    runtime,
    call,
    resumedCommands,
    resumedEnvs,
    startFinishedWorker,
    sendFollowUp
  }
}
