import { describe, expect, it } from 'vitest'
import type {
  ClaudeManagedAccount,
  CodexManagedAccount
} from '../../../../../shared/agent-accounts/managed-account-types'
import type { ProviderRateLimits } from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { resolveLiveCrewAccountSlot } from '../../right-sidebar/duty-desk/duty-desk-model-label'
import type { AccountSlotSettings, AccountSlotUsage } from './account-slot-order'
import {
  formatAccountSlotLabel,
  resolveAntigravityAccountSummaries,
  resolveClaudeAccountSummaries,
  resolveCodexAccountSummaries
} from './account-slot-summary'

function reading(
  provider: ProviderRateLimits['provider'],
  usedPercent: number | null,
  extra: Partial<ProviderRateLimits> = {}
): ProviderRateLimits {
  return {
    provider,
    session:
      usedPercent === null
        ? null
        : { usedPercent, windowMinutes: 300, resetsAt: null, resetDescription: null },
    weekly: null,
    updatedAt: 1,
    error: null,
    status: usedPercent === null ? 'error' : 'ok',
    ...extra
  }
}

function inactive(accountId: string, rateLimits: ProviderRateLimits | null, isFetching = false) {
  return { accountId, rateLimits, updatedAt: 1, isFetching }
}

function claudeAccount(id: string): ClaudeManagedAccount {
  return {
    id,
    email: `${id}@example.test`,
    authMethod: 'subscription-oauth',
    managedAuthPath: '',
    createdAt: 1,
    updatedAt: 1,
    lastAuthenticatedAt: 1
  }
}

function codexAccount(id: string): CodexManagedAccount {
  return {
    id,
    email: `${id}@example.test`,
    managedHomePath: '',
    createdAt: 1,
    updatedAt: 1,
    lastAuthenticatedAt: 1
  }
}

const SETTINGS: AccountSlotSettings = {
  claudeManagedAccounts: ['a', 'b', 'c', 'd'].map(claudeAccount),
  // The user's saved order, not the order the accounts were added in, numbers the slots.
  providerAccountOrder: { claude: ['d', 'b', 'a', 'c'] },
  activeClaudeManagedAccountId: 'c',
  activeClaudeManagedAccountIdsByRuntime: { host: 'c', wsl: {} }
}

describe('account slot summaries', () => {
  it('names slots in Chinese and English', () => {
    expect(formatAccountSlotLabel(0, true)).toBe('账号1')
    expect(formatAccountSlotLabel(0, false)).toBe('Acct 1')
  })

  it('lists every Claude account in the saved order with its own usage', () => {
    const usage: AccountSlotUsage = {
      claude: reading('claude', 46),
      inactiveClaudeAccounts: [
        inactive('a', reading('claude', 13)),
        inactive('b', reading('claude', 0)),
        inactive('d', reading('claude', 0))
      ]
    }
    expect(resolveClaudeAccountSummaries(SETTINGS, usage, true)).toEqual([
      { id: 'd', slotLabel: '账号1', active: false, usedPercent: 0, state: 'ok' },
      { id: 'b', slotLabel: '账号2', active: false, usedPercent: 0, state: 'ok' },
      { id: 'a', slotLabel: '账号3', active: false, usedPercent: 13, state: 'ok' },
      { id: 'c', slotLabel: '账号4', active: true, usedPercent: 46, state: 'ok' }
    ])
  })

  it('gives each account the slot the Duty Desk badge shows', () => {
    const summaries = resolveClaudeAccountSummaries(SETTINGS, {}, true)
    expect(summaries).toHaveLength(4)
    for (const { id, slotLabel } of summaries) {
      expect(
        resolveLiveCrewAccountSlot({ agentType: 'claude', accountId: id }, SETTINGS, {}, true)
          ?.slotLabel
      ).toBe(slotLabel)
    }
  })

  it('separates a lapsed idle token from a sign-out, a failed read and a read in flight', () => {
    const usage: AccountSlotUsage = {
      claude: null,
      inactiveClaudeAccounts: [
        inactive('a', reading('claude', null, { usageMetadata: { failureKind: 'stale-token' } })),
        inactive(
          'b',
          reading('claude', null, { usageMetadata: { failureKind: 'missing-credentials' } })
        ),
        inactive('d', null, true)
      ]
    }
    const byId = new Map(
      resolveClaudeAccountSummaries(SETTINGS, usage, true).map((summary) => [summary.id, summary])
    )
    expect(byId.get('a')).toMatchObject({ state: 'waiting-run', usedPercent: null })
    expect(byId.get('b')).toMatchObject({ state: 'sign-in', usedPercent: null })
    expect(byId.get('c')).toMatchObject({ state: 'unavailable', usedPercent: null })
    expect(byId.get('d')).toMatchObject({ state: 'fetching', usedPercent: null })
  })

  it('keeps a reading on the account it was taken for right after a switch', () => {
    const usage: AccountSlotUsage = {
      claude: reading('claude', 71, {
        usageMetadata: { readingAccount: { accountId: 'a', runtime: 'host', wslDistro: null } }
      }),
      inactiveClaudeAccounts: [inactive('c', reading('claude', 5))]
    }
    const byId = new Map(
      resolveClaudeAccountSummaries(SETTINGS, usage, true).map((summary) => [summary.id, summary])
    )
    expect(byId.get('a')).toMatchObject({ usedPercent: 71, active: false })
    expect(byId.get('c')).toMatchObject({ usedPercent: 5, active: true })
  })

  it('covers Codex and Antigravity rosters', () => {
    expect(
      resolveCodexAccountSummaries(
        {
          codexManagedAccounts: ['x', 'y'].map(codexAccount),
          activeCodexManagedAccountId: 'x'
        },
        {
          codex: reading('codex', 20),
          inactiveCodexAccounts: [
            inactive(
              'y',
              reading('codex', null, {
                usageMetadata: { failureKind: 'delegated-refresh-required' }
              })
            )
          ]
        },
        false
      )
    ).toMatchObject([
      { id: 'x', slotLabel: 'Acct 1', active: true, usedPercent: 20, state: 'ok' },
      { id: 'y', slotLabel: 'Acct 2', active: false, usedPercent: null, state: 'waiting-run' }
    ])
    expect(
      resolveAntigravityAccountSummaries(
        {
          antigravity: reading('antigravity', 30),
          antigravityAccounts: [
            { accountId: 'g1', email: null, active: true, rateLimits: null },
            { accountId: 'g2', email: null, active: false, rateLimits: null }
          ],
          inactiveAntigravityReads: [{ accountId: 'g2', status: 'not-read' }]
        },
        true
      )
    ).toMatchObject([
      { slotLabel: '账号1', active: true, usedPercent: 30, state: 'ok' },
      { slotLabel: '账号2', active: false, usedPercent: null, state: 'waiting-run' }
    ])
  })
})
