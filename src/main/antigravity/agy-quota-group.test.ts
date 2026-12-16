import { expect, it } from 'vitest'
import { createHookListenerState } from '../../shared/agent-hook-listener/listener-state'
import { normalizeAntigravityEvent } from '../../shared/agent-hook-listener/providers/antigravity/antigravity-events'
import { antigravityQuotaFailure } from '../acp/acp-dialects/antigravity-quota-notice'
import { agyGroupRemainingPercent, agyQuotaGroup, readAgySwitchBackups } from './agy-quota-group'
import { resolveAgySwitchCandidate } from '../providers/accounts/automatic-antigravity-quota-cuts'
import type { StoredAntigravityAccount } from './native-account-store'
import { parseAntigravityNativeCredential } from './native-credential-codec'
import { credential } from './native-account-test-fixtures'
import type { ProviderRateLimits } from '../../shared/agent-usage/rate-limits/rate-limit-types'

const account = (
  id: string,
  generation: number,
  signedOutAt?: number
): StoredAntigravityAccount => ({
  id,
  email: `${id}@example.invalid`,
  subject: id,
  authMethod: 'consumer',
  createdAt: 1,
  updatedAt: 100,
  credentials: credential(id, generation),
  ...(signedOutAt === undefined ? {} : { signedOutAt })
})

it('skips a saved account usage found signed out until a newer credential is saved', () => {
  const backups = (b: StoredAntigravityAccount) =>
    readAgySwitchBackups(
      { accounts: [account('a', 1), b, account('c', 3)], selectedAccountId: 'a' },
      parseAntigravityNativeCredential,
      new Set(),
      200
    )?.backups.map((entry) => entry.account.id)

  expect(backups(account('b', 2))).toEqual(['b', 'c'])
  expect(backups(account('b', 2, 150))).toEqual(['c'])
  expect(backups({ ...account('b', 2, 150), updatedAt: 160 })).toEqual(['b', 'c'])
})

it('files a real agy 1.5.24 quota Stop under its Gemini model group', () => {
  // Stop shape captured from agy 1.5.24; the error is the quota text agy printed on Dec 9.
  const error =
    'Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 106h34m52s.'
  const row = normalizeAntigravityEvent(createHookListenerState(), 'Stop', '', 'pane', {
    hookEventName: 'Stop',
    terminationReason: 'ERROR',
    error,
    fullyIdle: true,
    modelName: 'gemini-4-neon-medium',
    lastUserInput: 'say hi',
    conversationId: '11111111-1111-4111-8111-111111111111',
    rootConversationId: '11111111-1111-4111-8111-111111111111',
    executionNum: 0,
    continuationActive: false,
    cwd: '',
    workspacePaths: []
  })
  const at = Date.UTC(2026, 11, 9, 12)
  const message = row?.mainAgent?.failure?.message
  expect(message).toBe(error)
  expect(antigravityQuotaFailure(message ?? '', at)).toEqual({
    stopReason: 'rate_limit',
    usageLimit: { resetsAt: at + ((106 * 60 + 34) * 60 + 52) * 1000 }
  })
  expect(agyQuotaGroup(row?.model)).toBe('gemini')
})

it('prefers the Antigravity backup account with highest remaining quota for the failing group', async () => {
  const now = 1_700_000_000_000
  const reading = (remainingPercent: number): ProviderRateLimits =>
    ({
      provider: 'antigravity',
      status: 'ok',
      updatedAt: now - 10_000,
      error: null,
      session: null,
      weekly: null,
      buckets: [
        {
          id: 'gemini-weekly',
          name: 'Gemini Weekly',
          group: 'Gemini Models',
          usedPercent: 100 - remainingPercent,
          resetsAt: now + 3_600_000,
          windowMinutes: 10_080,
          resetDescription: null
        }
      ]
    }) as ProviderRateLimits

  const target = { runtime: 'host' as const, wslDistro: null }
  const backupLow: StoredAntigravityAccount = {
    ...account('b', 2),
    usage: [{ target, rateLimits: reading(25) }]
  }
  const backupHigh: StoredAntigravityAccount = {
    ...account('c', 3),
    usage: [{ target, rateLimits: reading(90) }]
  }
  expect(agyGroupRemainingPercent(reading(25), 'gemini', now, 60_000)).toBe(25)
  expect(agyGroupRemainingPercent(reading(90), 'gemini', now, 60_000)).toBe(90)

  const result = await resolveAgySwitchCandidate(
    [{ account: backupLow }, { account: backupHigh }],
    undefined,
    'gemini',
    target,
    now,
    60_000
  )
  expect(result).toEqual({
    candidate: { accountId: 'c', label: 'c@example.invalid' }
  })
})
