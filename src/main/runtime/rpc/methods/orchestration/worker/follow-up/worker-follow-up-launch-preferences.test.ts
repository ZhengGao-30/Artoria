import { afterEach, describe, expect, it, vi } from 'vitest'
import { tokenizeStartupCommand } from '../../../../../../../shared/agent-launch/startup/tui-agent-startup-shell'
import { testOrcaSessionId } from '../../../../../../../shared/agent-session/identity/orca-session-address-test-fixture'
import {
  agentSessionLeaseFixture,
  agentSessionRecordFixture
} from '../../../../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { agentSessionConversationView } from '../../../../../../../shared/agent-session/lifecycle/leases/agent-session-conversation-view'
import { setStructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import {
  mintStructuredWorkerHandle,
  mintStructuredWorkerPaneKey,
  structuredWorkerProcessIncarnation
} from '../../../../../orchestration/terminal-authority/structured-sessions/structured-worker-identity'
import { coordinatorPaneKey, isStartReceipt } from '../release/worker-release.test-fixture'
import { createFollowUpLaunchFixture } from './worker-follow-up-launch.test-fixture'

describe('worker follow-up model and effort inheritance (#63365)', () => {
  let activeDb: ReturnType<typeof createFollowUpLaunchFixture>['db'] | null = null

  afterEach(() => {
    activeDb?.close()
    activeDb = null
    vi.restoreAllMocks()
  })

  it('inherits Codex model and effort across reopened and chained follow-ups', async () => {
    const { db, resumedCommands, startFinishedWorker, sendFollowUp, call } =
      createFollowUpLaunchFixture()
    activeDb = db
    const first = await startFinishedWorker(
      { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' },
      { sessionId: 'codex-thread-1' }
    )

    const followUp = await sendFollowUp(first.dispatchId)
    expect(followUp).toMatchObject({
      state: 'ready',
      delivery: 'reopened',
      followUpOf: first.dispatchId,
      launch: {
        requested: { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' },
        effective: { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' }
      }
    })
    expect(followUp).not.toHaveProperty('warning')
    if (!isStartReceipt(followUp)) {
      throw new Error('expected follow-up receipt')
    }
    const persisted: unknown = JSON.parse(
      db.getWorkerDispatch(followUp.dispatchId)?.start_options ?? '{}'
    )
    expect(persisted).toMatchObject({
      agent: 'codex',
      launch: {
        requested: { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' },
        effective: { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' }
      }
    })
    expect(resumedCommands).toHaveLength(1)
    const firstTokens = tokenizeStartupCommand(resumedCommands[0], 'posix')
    expect(firstTokens.ok && firstTokens.tokens).toEqual([
      'codex',
      '-c',
      'disable_paste_burst=true',
      '-m',
      'gpt-5.2-codex',
      '-c',
      'model_reasoning_effort=high',
      '-c',
      'check_for_update_on_startup=false',
      'resume',
      'codex-thread-1'
    ])

    // Settle and release the follow-up; a second follow-up in the chain must still inherit both.
    const followUpDispatch = db.getDispatchContextById(followUp.dispatchId)!
    expect(
      db.settleWorkerReport({
        taskId: followUpDispatch.task_id,
        dispatchId: followUp.dispatchId,
        outcome: 'succeeded',
        result: 'round two done'
      }).action
    ).toBe('settled')
    await expect(
      call('orchestration.workerRelease', { dispatch: followUp.dispatchId })
    ).resolves.toMatchObject({ state: 'released' })

    const chained = await sendFollowUp(followUp.dispatchId, 'Third round')
    expect(chained).toMatchObject({
      state: 'ready',
      delivery: 'reopened',
      followUpOf: followUp.dispatchId,
      launch: {
        requested: { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' },
        effective: { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' }
      }
    })
    expect(resumedCommands).toHaveLength(2)
    const secondTokens = tokenizeStartupCommand(resumedCommands[1], 'posix')
    expect(secondTokens.ok && secondTokens.tokens).toEqual([
      'codex',
      '-c',
      'disable_paste_burst=true',
      '-m',
      'gpt-5.2-codex',
      '-c',
      'model_reasoning_effort=high',
      '-c',
      'check_for_update_on_startup=false',
      'resume',
      'codex-thread-1'
    ])
  })

  it('inherits Claude model and effort on reopened follow-up and on reopen fallback to fresh start', async () => {
    const { db, runtime, resumedCommands, startFinishedWorker, sendFollowUp } =
      createFollowUpLaunchFixture()
    activeDb = db
    const first = await startFinishedWorker(
      { agent: 'claude', model: 'opus', effort: 'high' },
      { sessionId: 'claude-sess-1', hookEffort: 'medium' }
    )

    const reopened = await sendFollowUp(first.dispatchId)
    expect(reopened).toMatchObject({
      state: 'ready',
      delivery: 'reopened',
      followUpOf: first.dispatchId,
      launch: {
        requested: { agent: 'claude', model: 'opus', effort: 'high' },
        effective: { agent: 'claude', model: 'opus', effort: 'high' }
      }
    })
    expect(reopened).not.toHaveProperty('warning')
    expect(resumedCommands).toHaveLength(1)
    const tokens = tokenizeStartupCommand(resumedCommands[0], 'posix')
    expect(tokens.ok && tokens.tokens).toEqual([
      'claude',
      '--model',
      'opus',
      '--effort',
      'high',
      '--resume',
      'claude-sess-1'
    ])

    // When reopen refuses before spawning, the fresh fallback must still carry model and effort.
    const second = await startFinishedWorker(
      { agent: 'claude', model: 'opus', effort: 'high' },
      { sessionId: 'claude-sess-2' }
    )
    vi.spyOn(runtime, 'resumeAgentSessionInWorkspace').mockResolvedValueOnce({
      ok: false,
      reason: 'no_resume_command'
    })
    const createCountBefore = vi.mocked(runtime.createTerminal).mock.calls.length
    const fellBack = await sendFollowUp(second.dispatchId, 'Fallback round')
    expect(fellBack).toMatchObject({
      state: 'ready',
      delivery: 'started_fresh',
      followUpOf: second.dispatchId,
      launch: {
        requested: { agent: 'claude', model: 'opus', effort: 'high' },
        effective: { agent: 'claude', model: 'opus', effort: 'high' }
      }
    })
    expect(vi.mocked(runtime.createTerminal).mock.calls[createCountBefore]?.[1]).toMatchObject({
      startupAgent: 'claude',
      launchPreferences: { model: 'opus', effort: 'high' }
    })
  })

  it('drops unsupported inherited preferences as a unit with a warning on reopened and fresh follow-ups', async () => {
    const { db, runtime, resumedCommands, startFinishedWorker, sendFollowUp } =
      createFollowUpLaunchFixture()
    activeDb = db
    const probe = vi
      .spyOn(runtime, 'probeOrchestrationOpenCodeModelLaunchSupport')
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)

    // 1. OpenCode terminal reopen cannot verify resume model preferences -> drop with warning.
    const openCodeReopenWorker = await startFinishedWorker(
      { agent: 'opencode', model: 'anthropic/claude-sonnet-4-5' },
      { sessionId: 'oc-sess-1' }
    )
    const openCodeReopened = await sendFollowUp(openCodeReopenWorker.dispatchId)
    expect(openCodeReopened).toMatchObject({
      state: 'ready',
      delivery: 'reopened',
      followUpOf: openCodeReopenWorker.dispatchId,
      launch: {
        requested: { agent: 'opencode', model: null, effort: null },
        effective: { agent: 'opencode', model: null, effort: null }
      },
      warning:
        'not carrying over model anthropic/claude-sonnet-4-5 from the earlier worker: OpenCode resume preferences are not verified by this execution host.'
    })
    expect(resumedCommands).toHaveLength(1)
    expect(resumedCommands[0]).not.toContain('anthropic/claude-sonnet-4-5')

    // 2. OpenCode fresh follow-up where host probe now returns false -> drop with warning.
    const openCodeFreshWorker = await startFinishedWorker({
      agent: 'opencode',
      model: 'anthropic/claude-sonnet-4-5'
    })
    const createCountBefore = vi.mocked(runtime.createTerminal).mock.calls.length
    const openCodeFresh = await sendFollowUp(openCodeFreshWorker.dispatchId)
    expect(openCodeFresh).toMatchObject({
      state: 'ready',
      delivery: 'started_fresh',
      followUpOf: openCodeFreshWorker.dispatchId,
      launch: {
        requested: { agent: 'opencode', model: null, effort: null },
        effective: { agent: 'opencode', model: null, effort: null }
      },
      warning:
        'not carrying over model anthropic/claude-sonnet-4-5 from the earlier worker: OpenCode cannot apply a model choice on this execution host. Use a fresh local terminal in an existing workspace, or omit --model.'
    })
    expect(vi.mocked(runtime.createTerminal).mock.calls[createCountBefore]?.[1]).not.toHaveProperty(
      'launchPreferences'
    )
    expect(probe).toHaveBeenCalledTimes(3)

    // 3. Incompatible model/effort pair on fresh follow-up -> drop both as a unit with warning.
    const claudeWorker = await startFinishedWorker({
      agent: 'claude',
      model: 'opus',
      effort: 'high'
    })
    db.db.prepare('UPDATE worker_dispatches SET start_options = ? WHERE dispatch_id = ?').run(
      JSON.stringify({
        agent: 'claude',
        launch: {
          requested: { agent: 'claude', model: 'haiku', effort: 'high' },
          effective: { agent: 'claude', model: 'haiku', effort: 'high' }
        }
      }),
      claudeWorker.dispatchId
    )
    const claudeCountBefore = vi.mocked(runtime.createTerminal).mock.calls.length
    const droppedPair = await sendFollowUp(claudeWorker.dispatchId)
    expect(droppedPair).toMatchObject({
      state: 'ready',
      delivery: 'started_fresh',
      followUpOf: claudeWorker.dispatchId,
      launch: {
        requested: { agent: 'claude', model: null, effort: null },
        effective: { agent: 'claude', model: null, effort: null }
      },
      warning:
        'not carrying over model haiku / effort high from the earlier worker: Agent claude model haiku does not support effort high.'
    })
    expect(vi.mocked(runtime.createTerminal).mock.calls[claudeCountBefore]?.[1]).not.toHaveProperty(
      'launchPreferences'
    )
  })

  it('does not carry prior model and effort when the saved conversation belongs to a different agent', async () => {
    const { db, resumedCommands, startFinishedWorker, sendFollowUp } = createFollowUpLaunchFixture()
    activeDb = db
    const first = await startFinishedWorker(
      { agent: 'codex', model: 'gpt-5.2-codex', effort: 'high' },
      { sessionId: 'other-claude-sess', agent: 'claude' }
    )

    const followUp = await sendFollowUp(first.dispatchId)
    expect(followUp).toMatchObject({
      state: 'ready',
      delivery: 'reopened',
      followUpOf: first.dispatchId,
      launch: {
        requested: { agent: 'claude', model: null, effort: null },
        effective: { agent: 'claude', model: null, effort: null }
      }
    })
    expect(followUp).not.toHaveProperty('warning')
    expect(resumedCommands).toHaveLength(1)
    expect(resumedCommands[0]).not.toContain('gpt-5.2-codex')
  })

  it("reports a reopened structured chat's own options rather than the dispatch's recorded pair", async () => {
    const { db, runtime, sendFollowUp } = createFollowUpLaunchFixture()
    activeDb = db
    const dshSession = testOrcaSessionId('9a41a4a2-2463-41db-a47d-1e63b470c7d1')
    const dshHandle = mintStructuredWorkerHandle()
    const visible = new Set<string>()
    const baseRecord = agentSessionRecordFixture(
      agentSessionLeaseFixture({
        sessionId: dshSession,
        claimStatus: 'released',
        ownerProcess: null,
        reservedSpawnToken: null
      })
    )
    const record = {
      ...baseRecord,
      provider: 'dsh' as const,
      location: { ...baseRecord.location, workspaceId: 'repo::worktree' },
      options: { model: 'deepseek-official/deepseek-v4-pro', effort: 'high' }
    }
    const host = {
      isSessionTabVisible: (id: string) => visible.has(id),
      revealSession: async (sessionId: string) => ({
        sessionId,
        workspaceId: 'repo::worktree',
        agent: 'dsh',
        readable: true
      }),
      send: async (_caller: unknown, request: { envelope: { clientOperationId: string } }) => ({
        ok: true,
        replayed: false,
        fence: 7,
        cursor: { epoch: 'test', sequence: 1 },
        value: {
          clientMessageId: request.envelope.clientOperationId,
          queued: { messageId: request.envelope.clientOperationId, position: 1, state: 'waiting' }
        }
      }),
      deps: {
        store: {
          getRecord: (id: string) => (id === dshSession ? record : null),
          getConversation: (id: string) =>
            id === dshSession ? agentSessionConversationView(record) : null,
          listConversations: () => [agentSessionConversationView(record)]
        }
      }
    }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: structured follow-up reopen reads only these host methods.
    setStructuredAgentSessionHost(host as never)
    vi.spyOn(runtime, 'ensureStructuredAgentSessionHost').mockResolvedValue()
    vi.spyOn(runtime, 'publishStructuredAgentSessionTab').mockImplementation(async (input) => {
      visible.add(input.sessionId)
    })
    try {
      const runId = db.createRun({
        objective: 'Structured follow-up test Run',
        coordinatorHandle: 'term_coord',
        coordinatorPaneKey
      }).id
      const { dispatch } = db.createStartingWorkerDispatch({
        taskSpec: 'Earlier structured work',
        taskRunId: runId,
        creator: { kind: 'terminal', handle: 'term_coord', paneKey: coordinatorPaneKey },
        maxDepth: 3,
        startOptions: {
          agent: 'dsh',
          launch: {
            requested: {
              agent: 'dsh',
              model: 'deepseek-official/deepseek-v4-flash',
              effort: 'max'
            },
            effective: {
              agent: 'dsh',
              model: 'deepseek-official/deepseek-v4-flash',
              effort: 'max'
            }
          }
        },
        runtimeEpoch: runtime.getRuntimeId()
      })
      db.prepareStartingWorkerAuthority({
        dispatchId: dispatch.id,
        handle: dshHandle,
        paneKey: mintStructuredWorkerPaneKey(dshSession),
        processIncarnation: structuredWorkerProcessIncarnation(dshSession),
        hostScope: JSON.stringify({ kind: 'local', hostId: 'local' }),
        worktreeId: 'repo::worktree',
        setupState: 'not_applicable',
        effects: [],
        terminalOwnership: 'created'
      })
      db.failWorkerStart(dispatch.id, 'dispatch_input', 'Prior attempt ended')

      const receipt = await sendFollowUp(dispatch.id, 'Continue structured work')
      expect(receipt).toMatchObject({
        state: 'ready',
        delivery: 'reopened',
        followUpOf: dispatch.id,
        launch: {
          requested: { agent: 'dsh', model: null, effort: null },
          effective: {
            agent: 'dsh',
            model: 'deepseek-official/deepseek-v4-pro',
            effort: 'high'
          }
        }
      })
      expect(receipt).not.toHaveProperty('warning')
    } finally {
      setStructuredAgentSessionHost(null)
    }
  })
})
