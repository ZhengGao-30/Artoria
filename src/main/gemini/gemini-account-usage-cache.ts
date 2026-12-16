import type { LaunchAccountUsage } from '../../shared/agent-accounts/launch-account-selection'
import { fetchGeminiRateLimits } from '../rate-limits/providers/gemini/gemini-usage-fetcher'
import type { ManagedDataAccountService } from '../managed-data-accounts/service'

export type GeminiAccountQuotaSummary = {
  remainingPercent: number | null
  resetAt: string | null
  updatedAt: number
  error?: string
}

const CACHE_TTL_MS = 2 * 60 * 1000
const cache = new Map<string, GeminiAccountQuotaSummary>()

export function getCachedGeminiAccountUsage(accountId: string): LaunchAccountUsage | null {
  const entry = cache.get(accountId)
  if (!entry || entry.remainingPercent === null) {
    return null
  }
  const used = Math.max(0, Math.min(100, Math.round(100 - entry.remainingPercent)))
  return {
    sessionUsedPercent: used,
    weeklyUsedPercent: null,
    updatedAt: entry.updatedAt
  }
}

export async function refreshGeminiAccountsQuota(
  service: Pick<ManagedDataAccountService, 'list' | 'environmentForAccount'>,
  signal?: AbortSignal,
  force = false
): Promise<Record<string, GeminiAccountQuotaSummary>> {
  const state = service.list('gemini')
  const now = Date.now()
  const out: Record<string, GeminiAccountQuotaSummary> = {}
  await Promise.all(
    state.accounts.map(async (account) => {
      const existing = cache.get(account.id)
      if (!force && existing && now - existing.updatedAt < CACHE_TTL_MS && !existing.error) {
        out[account.id] = existing
        return
      }
      try {
        const home = service.environmentForAccount('gemini', account.id, state).GEMINI_CLI_HOME
        const limits = await fetchGeminiRateLimits(true, signal, home)
        const summary: GeminiAccountQuotaSummary =
          limits.status === 'ok' && limits.session
            ? {
                remainingPercent: Math.max(0, Math.round(100 - limits.session.usedPercent)),
                resetAt:
                  limits.session.resetsAt !== null
                    ? new Date(limits.session.resetsAt).toISOString()
                    : null,
                updatedAt: limits.updatedAt
              }
            : {
                remainingPercent: null,
                resetAt: null,
                updatedAt: Date.now(),
                ...(limits.error ? { error: limits.error } : {})
              }
        cache.set(account.id, summary)
        out[account.id] = summary
      } catch (error) {
        const summary: GeminiAccountQuotaSummary = {
          remainingPercent: null,
          resetAt: null,
          updatedAt: Date.now(),
          error: error instanceof Error ? error.message : String(error)
        }
        cache.set(account.id, summary)
        out[account.id] = summary
      }
    })
  )
  return out
}
