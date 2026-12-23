// A restored pane whose process was lost: a Claude worker's comes back on the worker's own account while
// the host has another one selected, and any other terminal follows the selection.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { claudeStateFile } from '../../../claude-accounts/sign-in/claude-account-folder'
import { getLaunchAccountInFlight } from '../../../providers/accounts/launch-account-inflight'
import {
  claudeUsageReading,
  cleanUpLaunchAccounts,
  savedClaudeAccounts
} from '../../../providers/accounts/launch-account.test-fixture'
import { OrchestrationDb } from '../../../runtime/orchestration/db/orchestration-db'
import {
  recordWorkerLaunchAccount,
  recordWorkerResumeSession
} from '../../../runtime/orchestration/db/dispatch-context/worker-follow-up-lineage'
import type { PtyRuntimeControllerDeps } from '../runtime/controller-deps'
import { createRuntimePtySpawnState } from '../runtime/spawn-state'
import { runPtySpawn } from './spawn-operation'

const WORKER_PANE = 'tab_worker:11111111-1111-4111-8111-111111111111'
const OTHER_PANE = 'tab_other:22222222-2222-4222-8222-222222222222'
const WORKER_CONVERSATION = '33333333-3333-4333-8333-333333333333'
const HANDLE = 'term_restored'

let db: OrchestrationDb | undefined
afterEach(async () => {
  await getLaunchAccountInFlight().prune({
    isTerminalRunningAgent: async () => false,
    terminalExists: () => false
  })
  db?.close()
  db = undefined
  cleanUpLaunchAccounts()
  vi.restoreAllMocks()
})

/** Accounts a and b with b selected, and a worker whose conversation is saved in `folder`.
 *  `external`: it ran in the user's own terminal. `startedOn`: its agent reported no transcript
 *  path, and only the account saved with it names one. */
function hostWithWorker(
  folderOf: 'a' | 'system-default',
  terminalOwnership: 'created' | 'external' = 'created',
  startedOn?: 'a' | null
) {
  const accounts = savedClaudeAccounts(
    { a: claudeUsageReading('a', 10), b: claudeUsageReading('b', 10) },
    'b'
  )
  const { router } = accounts
  const folder = folderOf === 'a' ? router.accountHome('a') : router.systemDefaultHome()
  const transcriptPath =
    startedOn === undefined
      ? join(folder, 'projects', 'work', `${WORKER_CONVERSATION}.jsonl`)
      : undefined
  db = new OrchestrationDb(':memory:')
  const run = db.createRun({ objective: 'r', coordinatorHandle: null, coordinatorPaneKey: null })
  const { dispatch } = db.createStartingWorkerDispatch({
    taskSpec: 'worker',
    taskRunId: run.id,
    creator: { kind: 'system' },
    maxDepth: 2,
    startOptions: { agent: 'claude' }
  })
  db.prepareStartingWorkerAuthority({
    dispatchId: dispatch.id,
    handle: 'term_worker',
    paneKey: WORKER_PANE,
    processIncarnation: 'pty-worker:11111111-1111-4111-8111-111111111111',
    worktreeId: 'repo::/work',
    setupState: 'not_applicable',
    effects: [],
    terminalOwnership
  })
  if (startedOn !== undefined) {
    recordWorkerLaunchAccount(db, dispatch.id, startedOn)
  }
  recordWorkerResumeSession(db, db.getWorkerTerminalResourceByOwner(dispatch.id)!.id, {
    paneKey: WORKER_PANE,
    processIncarnation: 'pty-worker:11111111-1111-4111-8111-111111111111',
    connectionId: null,
    agent: 'claude',
    providerSession: {
      key: 'session_id',
      id: WORKER_CONVERSATION,
      ...(transcriptPath ? { transcriptPath } : {})
    },
    observedAt: 0
  })
  return { ...accounts, transcriptPath, dispatchId: dispatch.id }
}

/** What the terminal host is asked to start for a pane restored from its saved conversation. */
async function restorePane(
  host: ReturnType<typeof hostWithWorker>,
  paneKey: string,
  conversation = WORKER_CONVERSATION
) {
  const spawned: { env?: Record<string, string>; command?: string }[] = []
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a restored start reads only these deps.
  const deps = {
    runtime: {
      getExistingOrchestrationDb: () => db ?? null,
      openAgentSessionRecordStore: async () => ({
        listConversations: () => [],
        getVisibleSessionTabIndex: () => null
      })
    },
    trustedTerminalHandleEnv: new Set<string>(),
    getLocalPtyStartupPromise: () => undefined,
    resolvePtySpawnStartupCwd: () => '/work'
  } as unknown as PtyRuntimeControllerDeps
  const command = `claude --resume ${conversation}`
  const state = createRuntimePtySpawnState(deps, {
    cols: 80,
    rows: 24,
    command,
    launchAgent: 'claude',
    resumeOrigin: 'saved',
    resumeProviderSession: {
      key: 'session_id',
      id: conversation,
      ...(host.transcriptPath
        ? { transcriptPath: host.transcriptPath.replace(WORKER_CONVERSATION, conversation) }
        : {})
    }
  })
  await runPtySpawn({
    state,
    prepare: async () => {
      const selected = host.router.accountHome('b')
      const env = {
        CLAUDE_CONFIG_DIR: selected,
        ORCA_CLAUDE_INJECTED_CONFIG_DIR: selected,
        ORCA_CLAUDE_PROFILE_POINTER: host.router.pointerPath
      }
      state.spawnOptions = { cols: 80, rows: 24, command, env }
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the start only calls spawn.
      state.provider = {
        spawn: async (options: (typeof spawned)[number]) => {
          spawned.push(options)
          return { id: 'pty-restored' }
        }
      } as unknown as typeof state.provider
    },
    facts: () => ({
      sessionId: undefined,
      paneKey: null,
      savedResumePaneKey: paneKey,
      preAllocatedHandle: HANDLE
    }),
    commit: async () => ({ kind: 'committed', result: state.result })
  })
  expect(spawned).toHaveLength(1)
  return { ...spawned[0], result: state.result }
}

const workersOnAccounts = () =>
  Object.fromEntries(getLaunchAccountInFlight().workerCounts('claude'))

it.each([
  { pane: 'its own pane', paneKey: WORKER_PANE },
  { pane: 'another pane, as a slept worker does', paneKey: OTHER_PANE },
  { pane: 'its own pane without a transcript path', paneKey: WORKER_PANE, startedOn: 'a' as const },
  { pane: 'another pane without a transcript path', paneKey: OTHER_PANE, startedOn: 'a' as const }
])('a worker comes back on its own account in $pane, counted once', async (restored) => {
  const { paneKey, startedOn } = restored
  const host = hostWithWorker('a', 'created', startedOn)

  await restorePane(host, paneKey)
  const { env, command } = await restorePane(host, paneKey)

  expect(command).toBe(`claude --resume ${WORKER_CONVERSATION}`)
  expect(env?.CLAUDE_CONFIG_DIR).toBe(host.router.accountHome('a'))
  // The claude shell function follows the selection only while its folder is marked injected.
  expect(env).not.toHaveProperty('ORCA_CLAUDE_INJECTED_CONFIG_DIR')
  expect(workersOnAccounts()).toEqual({ a: 1 })
})

it('a worker on the System default login stays on it', async () => {
  const host = hostWithWorker('system-default')
  writeFileSync(
    claudeStateFile(host.router.userConfigDir(), host.router.userHome),
    JSON.stringify({ oauthAccount: { emailAddress: 'own@example.test' } })
  )

  const { env } = await restorePane(host, WORKER_PANE)

  expect(env).not.toHaveProperty('CLAUDE_CONFIG_DIR')
  expect(env).not.toHaveProperty('ORCA_CLAUDE_PROFILE_POINTER')
  expect(workersOnAccounts()).toEqual({})
})

it('a worker saved as started on the System default login stays on it', async () => {
  const host = hostWithWorker('system-default', 'created', null)

  const { env } = await restorePane(host, WORKER_PANE)

  expect(env).not.toHaveProperty('CLAUDE_CONFIG_DIR')
  expect(env).not.toHaveProperty('ORCA_CLAUDE_PROFILE_POINTER')
})

it('an ordinary terminal follows the selected account though a worker row mentions its id', async () => {
  const host = hostWithWorker('a')
  const conversation = '55555555-5555-4555-8555-555555555555'
  const row = db!.getWorkerTerminalResourceByOwner(host.dispatchId)!
  db!.db
    .prepare('UPDATE worker_terminal_resources SET resume_session = ? WHERE id = ?')
    .run(JSON.stringify({ ...JSON.parse(row.resume_session!), note: conversation }), row.id)

  const { env } = await restorePane(host, OTHER_PANE, conversation)

  expect(env?.CLAUDE_CONFIG_DIR).toBe(host.router.accountHome('b'))
  expect(workersOnAccounts()).toEqual({})
})

it('an ordinary terminal follows the selected account', async () => {
  const host = hostWithWorker('a')

  const { env } = await restorePane(host, OTHER_PANE, '44444444-4444-4444-8444-444444444444')

  expect(env?.CLAUDE_CONFIG_DIR).toBe(host.router.accountHome('b'))
  expect(workersOnAccounts()).toEqual({})
})

it('the own terminal a user lent to a worker follows the selected account', async () => {
  const host = hostWithWorker('a', 'external')

  const { env } = await restorePane(host, WORKER_PANE)

  expect(env?.CLAUDE_CONFIG_DIR).toBe(host.router.accountHome('b'))
  expect(workersOnAccounts()).toEqual({})
})

it('a finished worker whose account was removed follows the selected account', async () => {
  const host = hostWithWorker('a')
  db?.failWorkerStart(host.dispatchId, 'agent_readiness', 'stopped')
  host.settings.claudeManagedAccounts = host.settings.claudeManagedAccounts.filter(
    ({ id }) => id !== 'a'
  )

  const { env, command } = await restorePane(host, WORKER_PANE)

  expect(command).toBe(`claude --resume ${WORKER_CONVERSATION}`)
  expect(env?.CLAUDE_CONFIG_DIR).toBe(host.router.accountHome('b'))
})

it('a working worker whose account was removed is not resumed on another one', async () => {
  const logged = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const host = hostWithWorker('a')
  host.settings.claudeManagedAccounts = host.settings.claudeManagedAccounts.filter(
    ({ id }) => id !== 'a'
  )

  const { command, result } = await restorePane(host, WORKER_PANE)

  expect(command).toBeUndefined()
  // The pane is told its agent did not resume, and keeps the conversation to resume later.
  expect(result).toMatchObject({ agentResumeUnavailable: true, agentResumeRefused: 'unverifiable' })
  expect(workersOnAccounts()).toEqual({})
  expect(logged.mock.calls.flat().join('\n')).toContain(
    "The selected Claude account's folder is missing."
  )
})
