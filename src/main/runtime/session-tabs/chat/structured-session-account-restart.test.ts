import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { agentSessionRecordFixture } from '../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { createStructuredAgentSessionLogger } from '../../../native-chat/agent-session-wire/host/structured-agent-session-logger'
import { getStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import {
  closeTestStores,
  createStore,
  testState
} from '../../../persistence/persistence-test-harness'
import {
  claudeUsageReading,
  cleanUpLaunchAccounts,
  savedClaudeAccounts,
  savedWorkerChat
} from '../../../providers/accounts/launch-account.test-fixture'
import { stopStructuredAgentSessionRuntime } from '../../agent-session/installation/structured-agent-session-runtime'
import {
  closeTestAgentSessionRecordStores,
  openTestAgentSessionRecordStoreSlot
} from '../../agent-session/records/agent-session-record-store-test-harness'
import { OrcaRuntimeService } from '../../orca-runtime'

const WORKER = '9412200c-0000-4000-8000-000000000001'
const ORDINARY = '9412200c-0000-4000-8000-000000000002'

it('holds a worker to its account after a restart until that account is removed and its work is done', async () => {
  testState.dir = mkdtempSync(join(tmpdir(), 'orca-chat-restart-'))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { db, dispatchId } = savedWorkerChat(WORKER)
  const { settings, router } = savedClaudeAccounts(
    { selected: claudeUsageReading('selected', 10), other: claudeUsageReading('other', 10) },
    'selected'
  )
  const store = createStore()
  store.updateSettings({ claudeManagedAccounts: settings.claudeManagedAccounts })
  const runtime = new OrcaRuntimeService(store)
  runtime.setOrchestrationDb(db)
  try {
    await openTestAgentSessionRecordStoreSlot({
      stateDirectory: testState.dir,
      hostId: 'local',
      logger: createStructuredAgentSessionLogger(),
      legacySessionTabIds: [],
      teammateHomeBots: () => []
    })
    // The chat host alone wires the lookup of saved workers; this process has loaded none.
    await runtime.ensureStructuredAgentSessionHost()
    const keeps = getStructuredAgentSessionHost()?.deps.keepsLaunchAccount
    const record = {
      ...agentSessionRecordFixture(),
      sessionId: WORKER,
      provider: 'claude' as const,
      accountHome: { variable: 'CLAUDE_CONFIG_DIR' as const, path: router.accountHome('other') }
    }
    expect(keeps?.(record)).toBe(true)
    expect(keeps?.({ ...record, sessionId: ORDINARY })).toBe(false)

    store.updateSettings({ claudeManagedAccounts: settings.claudeManagedAccounts.slice(0, 1) })
    expect(keeps?.(record)).toBe(true)
    db.failWorkerStart(dispatchId, 'agent_readiness', 'stopped')
    expect(keeps?.(record)).toBe(false)
  } finally {
    await stopStructuredAgentSessionRuntime()
    await closeTestAgentSessionRecordStores()
    cleanUpLaunchAccounts()
    await closeTestStores()
    vi.restoreAllMocks()
    rmSync(testState.dir, { recursive: true, force: true, maxRetries: 5 })
  }
}, 120_000)
