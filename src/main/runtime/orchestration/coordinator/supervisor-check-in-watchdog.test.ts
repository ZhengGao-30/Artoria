import { describe, expect, it, vi } from 'vitest'
import { createDefaultAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-presets'
import type { AgentModesGlobalSettings } from '../../../../shared/agent-modes/agent-mode-types'
import {
  createSupervisorCheckInWatchdog,
  parseOrchestrationTimestampMs,
  type ActiveWorkerDispatchRow,
  type SupervisorWatchdogHost
} from './supervisor-check-in-watchdog'

function makeHarness(initialIntervalMinutes = 5) {
  let currentNow = Date.parse('2026-12-14T10:00:00Z')
  let coordinatorStatus: 'idle' | 'working' | 'attention' = 'idle'
  let rows: ActiveWorkerDispatchRow[] = [
    {
      dispatch_id: 'disp-1',
      run_id: 'run-1',
      task_id: 'task-1',
      assignee_handle: 'worker-claude-1',
      assignee_session_id: 'sess-w1',
      coordinator_session_id: 'coord-root',
      dispatched_at: '2026-12-14 10:00:00',
      created_at: '2026-12-14 10:00:00',
      progress_note: 'running smoke check',
      task_title: '2D Toy Verification',
      worktree_id: 'repo-1:wt-1',
      worker_state: 'ready'
    }
  ]

  const sent: Array<{ sessionId: string; text: string }> = []
  const host: SupervisorWatchdogHost = {
    readStatusSummary: () => ({ status: coordinatorStatus }),
    send: vi.fn<SupervisorWatchdogHost['send']>(async (_caller, input) => {
      const textBlock = input.body.blocks.find((b) => b.type === 'text')
      sent.push({
        sessionId: input.envelope.sessionId,
        text: textBlock && 'text' in textBlock ? textBlock.text : ''
      })
      return {
        ok: true,
        replayed: false,
        fence: 7,
        cursor: { epoch: 'epoch-1', sequence: 1 },
        value: {
          clientMessageId: input.envelope.clientOperationId,
          queued: {
            messageId: 'msg-1',
            position: 0,
            state: 'dispatched'
          }
        }
      }
    }),
    waitForSendSettlement: vi.fn(),
    deps: {
      store: {
        getRecord: (sessionId) =>
          sessionId === 'coord-root'
            ? {
                location: { workspaceId: 'repo-1:wt-1' },
                lease: { runtimeFence: 7 }
              }
            : null
      }
    }
  }

  const defaults = createDefaultAgentModesSettings()
  defaults.modes[0] = {
    ...defaults.modes[0]!,
    supervisorCheckInMinutes: initialIntervalMinutes
  }
  const settings: AgentModesGlobalSettings = {
    agentModes: defaults,
    agentModeProjectBindings: { 'repo-1': 'research' }
  }

  const db = {
    db: {
      prepare: () => ({
        all: () => rows
      })
    }
  }

  const watchdog = createSupervisorCheckInWatchdog({
    getDb: () => db as never,
    getHost: () => host,
    getSettings: () => settings,
    getRepos: () => [{ id: 'repo-1', path: '/tmp/repo-1' }],
    resolveCoordinatorSessionId: (rootId) => rootId,
    now: () => currentNow
  })

  return {
    watchdog,
    sent,
    advanceMinutes: (m: number) => {
      currentNow += m * 60_000
    },
    setStatus: (next: 'idle' | 'working' | 'attention') => {
      coordinatorStatus = next
    },
    setRows: (next: ActiveWorkerDispatchRow[]) => {
      rows = next
    },
    setIntervalMinutes: (m: number) => {
      defaults.modes[0] = {
        ...defaults.modes[0]!,
        supervisorCheckInMinutes: m
      }
    }
  }
}

describe('parseOrchestrationTimestampMs', () => {
  it('parses SQLite UTC datetime strings as UTC milliseconds', () => {
    expect(parseOrchestrationTimestampMs('2026-12-14 10:00:00')).toBe(
      Date.parse('2026-12-14T10:00:00Z')
    )
    expect(parseOrchestrationTimestampMs(null)).toBeNull()
  })
})

describe('createSupervisorCheckInWatchdog', () => {
  it('waits until supervisorCheckInMinutes elapses, then wakes an idle coordinator', async () => {
    const harness = makeHarness(5)

    await harness.watchdog.tick()
    expect(harness.sent).toHaveLength(0)

    harness.advanceMinutes(4)
    await harness.watchdog.tick()
    expect(harness.sent).toHaveLength(0)

    harness.advanceMinutes(1)
    await harness.watchdog.tick()
    expect(harness.sent).toHaveLength(1)
    expect(harness.sent[0]?.text).toContain('every 5m')
    expect(harness.sent[0]?.text).toContain('2D Toy Verification')
    expect(harness.sent[0]?.text).toContain('worker-claude-1')
  })

  it('does not interrupt a working or attention-blocked coordinator and skips when disabled (0)', async () => {
    const harness = makeHarness(2)
    harness.setStatus('working')
    harness.advanceMinutes(5)
    await harness.watchdog.tick()
    expect(harness.sent).toHaveLength(0)

    harness.setStatus('attention')
    await harness.watchdog.tick()
    expect(harness.sent).toHaveLength(0)

    harness.setIntervalMinutes(0)
    harness.setStatus('idle')
    await harness.watchdog.tick()
    expect(harness.sent).toHaveLength(0)
  })
})
