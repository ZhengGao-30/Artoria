import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyLaunchAccountOverride } from '../../../../../../providers/accounts/launch-account-env'
import { getLaunchAccountInFlight } from '../../../../../../providers/accounts/launch-account-inflight'
import {
  claudeUsageReading,
  cleanUpLaunchAccounts,
  savedClaudeAccounts
} from '../../../../../../providers/accounts/launch-account.test-fixture'
import { recordWorkerResumeSession } from '../../../../../orchestration/db/dispatch-context/worker-follow-up-lineage'
import { isStartReceipt } from '../release/worker-release.test-fixture'
import { openClosedWorkerTerminal } from './closed-worker-terminal'
import { createFollowUpLaunchFixture } from './worker-follow-up-launch.test-fixture'

describe('a closed Claude worker terminal while another account is selected', () => {
  let activeDb: ReturnType<typeof createFollowUpLaunchFixture>['db'] | null = null

  afterEach(async () => {
    await getLaunchAccountInFlight().prune({
      isTerminalRunningAgent: async () => false,
      terminalExists: () => false
    })
    activeDb?.close()
    activeDb = null
    cleanUpLaunchAccounts()
    vi.restoreAllMocks()
  })

  type WorkerOptions = {
    unfinished?: true
    folderInWsl?: string
    idOnly?: true
    systemDefault?: true
  }

  /** A worker started while account a was selected, whose conversation is in a's folder; b is
   *  selected now. `idOnly`: its agent reported no transcript path. */
  async function workerOnAccountA(options: WorkerOptions = {}) {
    const { unfinished, folderInWsl, idOnly, systemDefault } = options
    const { router, settings, select } = savedClaudeAccounts(
      { a: claudeUsageReading('a', 10), b: claudeUsageReading('b', 10) },
      'a'
    )
    if (systemDefault) {
      settings.activeClaudeManagedAccountId = null
      settings.activeClaudeManagedAccountIdsByRuntime = { host: null, wsl: {} }
    }
    // A conversation recorded in this machine's paths resumes only on this machine's platform.
    const fixture = folderInWsl
      ? createFollowUpLaunchFixture('linux', { kind: 'wsl', hostId: 'local', distro: 'Ubuntu' })
      : createFollowUpLaunchFixture(process.platform)
    activeDb = fixture.db
    const transcriptPath = folderInWsl
      ? `${folderInWsl}/projects/work/claude-sess-own.jsonl`
      : join(router.accountHome('a'), 'projects', 'work', 'claude-sess-own.jsonl')
    const worker = await fixture.startFinishedWorker(
      { agent: 'claude' },
      {
        sessionId: 'claude-sess-own',
        ...(idOnly ? {} : { transcriptPath }),
        ...(unfinished ? { unfinished } : {})
      }
    )
    select('b')
    return { ...fixture, ...worker, router, settings }
  }

  type Worker = Awaited<ReturnType<typeof workerOnAccountA>>

  function removeAccountA({ settings }: Worker): void {
    settings.claudeManagedAccounts = settings.claudeManagedAccounts.filter(({ id }) => id !== 'a')
  }

  /** The row of a worker started before its account was saved with it. */
  function forgetSavedAccount({ db, dispatchId }: Worker): void {
    const { id, resume_session } = db.getWorkerTerminalResourceByOwner(dispatchId)!
    const { launchAccountId, ...older } = JSON.parse(resume_session!)
    expect(launchAccountId).toBe('a')
    db.db
      .prepare('UPDATE worker_terminal_resources SET resume_session = ? WHERE id = ?')
      .run(JSON.stringify(older), id)
  }

  function openTerminalOf({ runtime, db, dispatchId }: Worker) {
    const handle = db.getDispatchContextById(dispatchId)?.assignee_handle
    return openClosedWorkerTerminal(runtime, db, handle ?? '')
  }

  /** What the pane of the last resume starts with, on top of the selected account's folder. */
  function resumedEnv({ resumedEnvs, router }: Worker): Record<string, string> {
    const selected = router.accountHome('b')
    const env: Record<string, string> = {
      CLAUDE_CONFIG_DIR: selected,
      ORCA_CLAUDE_INJECTED_CONFIG_DIR: selected,
      ...resumedEnvs.at(-1)
    }
    applyLaunchAccountOverride(env, false)
    return env
  }

  const workerCounts = () => Object.fromEntries(getLaunchAccountInFlight().workerCounts('claude'))

  const routes = [
    {
      route: 'a follow-up',
      reopen: async (worker: Worker) => {
        await expect(worker.sendFollowUp(worker.dispatchId)).resolves.toMatchObject({
          state: 'ready',
          delivery: 'reopened'
        })
      }
    },
    {
      route: 'opening its terminal',
      reopen: async (worker: Worker) => {
        await expect(openTerminalOf(worker)).resolves.toMatchObject({ kind: 'terminal' })
      }
    },
    {
      route: 'the resume after an app restart',
      unfinished: true as const,
      reopen: async (worker: Worker) => {
        const resume = worker.runtime['terminalWorkerRestartResume']
        expect(resume.holdForReopen(worker.dispatchId, vi.fn())).toBe(true)
        resume.settleStartup()
        await vi.waitFor(() => expect(worker.resumedEnvs).toHaveLength(1), 10_000)
      }
    }
  ]

  it.each(
    routes.flatMap((route) => [
      { ...route, known: 'its saved account alone', idOnly: true as const },
      { ...route, known: 'its transcript folder alone', idOnly: undefined }
    ])
  )(
    'comes back on its own account by $route, known from $known, counted once',
    async ({ reopen, unfinished, idOnly }) => {
      const worker = await workerOnAccountA({ unfinished, idOnly })
      if (!idOnly) {
        forgetSavedAccount(worker)
      }

      await reopen(worker)

      expect(worker.resumedEnvs).toHaveLength(1)
      const env = resumedEnv(worker)
      expect(env.CLAUDE_CONFIG_DIR).toBe(worker.router.accountHome('a'))
      expect(env).not.toHaveProperty('ORCA_CLAUDE_INJECTED_CONFIG_DIR')
      expect(workerCounts()).toEqual({ a: 1 })
    }
  )

  it('keeps its account through a second follow-up, whatever its new pane reports', async () => {
    const worker = await workerOnAccountA({ idOnly: true })
    const { db } = worker
    const first = await worker.sendFollowUp(worker.dispatchId)
    if (!isStartReceipt(first)) {
      throw new Error('expected follow-up receipt')
    }
    const { id, pane_key, process_incarnation } = db.getWorkerTerminalResourceByOwner(
      first.dispatchId
    )!
    recordWorkerResumeSession(db, id, {
      paneKey: pane_key!,
      processIncarnation: process_incarnation!,
      connectionId: null,
      agent: 'claude',
      providerSession: { key: 'session_id', id: 'claude-sess-cleared' },
      observedAt: 0
    })
    db.settleWorkerReport({
      taskId: db.getDispatchContextById(first.dispatchId)!.task_id,
      dispatchId: first.dispatchId,
      outcome: 'succeeded',
      result: 'round two done'
    })
    await worker.call('orchestration.workerRelease', { dispatch: first.dispatchId })

    await worker.sendFollowUp(first.dispatchId, 'Third round')

    expect(worker.resumedCommands.at(-1)).toContain('claude-sess-cleared')
    expect(resumedEnv(worker).CLAUDE_CONFIG_DIR).toBe(worker.router.accountHome('a'))
  })

  it('comes back on the System default login it was started on', async () => {
    const worker = await workerOnAccountA({ idOnly: true, systemDefault: true })

    await worker.sendFollowUp(worker.dispatchId)

    expect(worker.resumedEnvs).toHaveLength(1)
    expect(resumedEnv(worker)).not.toHaveProperty('CLAUDE_CONFIG_DIR')
    expect(workerCounts()).toEqual({})
  })

  it('follows the selection when neither its account nor its folder is known', async () => {
    const worker = await workerOnAccountA({ idOnly: true })
    forgetSavedAccount(worker)

    await expect(worker.sendFollowUp(worker.dispatchId)).resolves.toMatchObject({
      state: 'ready',
      delivery: 'reopened'
    })

    expect(resumedEnv(worker).CLAUDE_CONFIG_DIR).toBe(worker.router.accountHome('b'))
    expect(workerCounts()).toEqual({})
  })

  it('leaves the account of a worker inside WSL to the guest, and counts it on none', async () => {
    const worker = await workerOnAccountA({ folderInWsl: '/home/me/.orca/claude-profiles/a/home' })
    expect(
      worker.db.getWorkerTerminalResourceByOwner(worker.dispatchId)?.resume_session
    ).not.toContain('launchAccountId')
    vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')

    await expect(worker.sendFollowUp(worker.dispatchId)).resolves.toMatchObject({
      state: 'ready',
      delivery: 'reopened'
    })

    expect(worker.resumedEnvs).toHaveLength(1)
    expect(worker.resumedEnvs[0]).not.toHaveProperty('CLAUDE_CONFIG_DIR')
    expect(workerCounts()).toEqual({})
  })

  it('opens on the selected account for the user once it finished and its account was removed', async () => {
    const worker = await workerOnAccountA()
    removeAccountA(worker)

    await expect(openTerminalOf(worker)).resolves.toMatchObject({ kind: 'terminal' })

    expect(worker.resumedEnvs).toHaveLength(1)
    expect(resumedEnv(worker).CLAUDE_CONFIG_DIR).toBe(worker.router.accountHome('b'))
    expect(workerCounts()).toEqual({})
  })

  it('is not resumed after an app restart with work due when its account was removed', async () => {
    const worker = await workerOnAccountA({ unfinished: true, idOnly: true })
    removeAccountA(worker)
    const lost = vi.fn()

    const resume = worker.runtime['terminalWorkerRestartResume']
    expect(resume.holdForReopen(worker.dispatchId, lost)).toBe(true)
    resume.settleStartup()

    await vi.waitFor(() => expect(lost).toHaveBeenCalledTimes(1), 10_000)
    expect(worker.resumedEnvs).toEqual([])
    expect(workerCounts()).toEqual({})
  })

  it('is refused a follow-up when its account was removed, and starts nothing', async () => {
    const worker = await workerOnAccountA()
    removeAccountA(worker)

    await expect(worker.sendFollowUp(worker.dispatchId)).resolves.toMatchObject({
      state: 'failed',
      lastError:
        "The selected Claude account's folder is missing. Sign in to it again or choose another account."
    })

    expect(worker.resumedEnvs).toEqual([])
    expect(workerCounts()).toEqual({})
  })
})
