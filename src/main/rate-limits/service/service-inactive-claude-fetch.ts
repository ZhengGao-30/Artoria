import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { NetworkProxySettings } from '../../../shared/network/network-proxy'
import type { InactiveClaudeAccount } from '../providers/claude/claude-managed-account-usage'
import type { ClaudeRejectedToken } from '../providers/claude/claude-usage-fetch-options'
import { INACTIVE_FETCH_DEBOUNCE_MS } from './service-types'

export type InactiveClaudeFetchHost = {
  isEnabled: (nativeChatPreview: boolean) => boolean
  isStopped: () => boolean
  getLastFetchAt: () => number
  setLastFetchAt: (at: number) => void
  pruneState: () => void
  resolveAccounts: () => InactiveClaudeAccount[]
  isCurrentAccount: (accountId: string) => boolean
  isRetryAfterActive: (limits: ProviderRateLimits | null) => boolean
  getGeneration: () => number
  beginCycle: () => { controller: AbortController; signal: AbortSignal }
  finishCycle: (controller: AbortController) => void
  readsByHome: () => Map<string, Promise<ProviderRateLimits>>
  allowUsagePanelSupplement: () => boolean
  networkProxySettings: () => NetworkProxySettings | undefined
  rejectedTokens: Map<string, ClaudeRejectedToken>
  cache: Map<string, ProviderRateLimits>
  fetching: Set<string>
  mergeFetch: (
    fresh: ProviderRateLimits,
    before: ProviderRateLimits | null,
    current: ProviderRateLimits | null,
    startedAt: number
  ) => ProviderRateLimits
  recordReading: (limits: ProviderRateLimits, accountId: string) => void
  pushToRenderer: () => void
  getActivePass: () => {
    promise: Promise<void>
    forced: boolean
    generation: number
    nativeChatPreview: boolean
    isAborted: () => boolean
  } | null
  setActivePass: (
    pass: {
      promise: Promise<void>
      forced: boolean
      generation: number
      nativeChatPreview: boolean
      isAborted: () => boolean
    } | null
  ) => void
  takeQueuedPass: () => QueuedInactiveClaudePass | null
  setQueuedPass: (queued: QueuedInactiveClaudePass | null) => void
}

export type QueuedInactiveClaudePass = {
  nativeChatPreview: boolean
  /** Reads past Retry-After and the rejected-token hold. */
  forced: boolean
  deferred: PromiseWithResolvers<void>
}

export async function runInactiveClaudeAccountsCoordinator(
  host: InactiveClaudeFetchHost,
  nativeChatPreview: boolean,
  force: boolean,
  skipDebounce = force
): Promise<void> {
  if (!host.isEnabled(nativeChatPreview) || host.isStopped()) {
    return
  }
  const active = host.getActivePass()
  if (active) {
    if (!skipDebounce) {
      return
    }
    const existingQueued = host.takeQueuedPass()
    if (existingQueued) {
      existingQueued.nativeChatPreview = existingQueued.nativeChatPreview && nativeChatPreview
      existingQueued.forced ||= force
      host.setQueuedPass(existingQueued)
      await existingQueued.deferred.promise
      return
    }
    // Coalesce onto a pass that reads as much only if its generation, preview scope, and signal are still live.
    if (
      (active.forced || !force) &&
      !active.isAborted() &&
      active.generation === host.getGeneration() &&
      (!active.nativeChatPreview || nativeChatPreview)
    ) {
      await active.promise
      return
    }
    const next = { nativeChatPreview, forced: force, deferred: Promise.withResolvers<void>() }
    host.setQueuedPass(next)
    await next.deferred.promise
    return
  }
  if (!skipDebounce && Date.now() - host.getLastFetchAt() < INACTIVE_FETCH_DEBOUNCE_MS) {
    return
  }
  const initialDeferred = Promise.withResolvers<void>()
  const activeSignalRef: { signal: AbortSignal | null } = { signal: null }
  const isAborted = (): boolean => activeSignalRef.signal?.aborted === true
  host.setActivePass({
    promise: initialDeferred.promise,
    forced: force,
    generation: host.getGeneration(),
    nativeChatPreview,
    isAborted
  })
  void runInactiveClaudeFetchLoop(host, nativeChatPreview, force, initialDeferred, activeSignalRef)
  await initialDeferred.promise
}

async function runInactiveClaudeFetchLoop(
  host: InactiveClaudeFetchHost,
  initialPreview: boolean,
  initialForce: boolean,
  initialDeferred: PromiseWithResolvers<void>,
  activeSignalRef: { signal: AbortSignal | null }
): Promise<void> {
  let nextPreview = initialPreview
  let nextForce = initialForce
  let currentDeferred = initialDeferred
  try {
    for (;;) {
      activeSignalRef.signal = null
      try {
        await runInactiveClaudeAccountsPass(host, nextPreview, nextForce, activeSignalRef)
      } catch (error) {
        console.warn('[rate-limits] Inactive Claude accounts refresh failed:', error)
      } finally {
        currentDeferred.resolve()
      }
      const queued = host.takeQueuedPass()
      if (!queued || host.isStopped()) {
        queued?.deferred.resolve()
        host.setActivePass(null)
        return
      }
      nextPreview = queued.nativeChatPreview
      nextForce = queued.forced
      currentDeferred = queued.deferred
      host.setActivePass({
        promise: currentDeferred.promise,
        forced: nextForce,
        generation: host.getGeneration(),
        nativeChatPreview: nextPreview,
        isAborted: () => activeSignalRef.signal?.aborted === true
      })
    }
  } catch (error) {
    console.warn('[rate-limits] Inactive Claude accounts coordinator failed:', error)
    currentDeferred.resolve()
    host.setActivePass(null)
    host.takeQueuedPass()?.deferred.resolve()
  }
}

async function runInactiveClaudeAccountsPass(
  host: InactiveClaudeFetchHost,
  nativeChatPreview: boolean,
  force: boolean,
  activeSignalRef?: { signal: AbortSignal | null }
): Promise<void> {
  if (!host.isEnabled(nativeChatPreview) || host.isStopped()) {
    return
  }
  host.pruneState()
  const accounts = host
    .resolveAccounts()
    .filter((account) => force || !host.isRetryAfterActive(host.cache.get(account.id) ?? null))
  if (accounts.length === 0) {
    return
  }
  const fetchGeneration = host.getGeneration()
  const { controller, signal } = host.beginCycle()
  if (activeSignalRef) {
    activeSignalRef.signal = signal
  }
  const readsByHome = host.readsByHome()
  const isCancelled = (): boolean =>
    signal.aborted ||
    host.isStopped() ||
    fetchGeneration !== host.getGeneration() ||
    !host.isEnabled(nativeChatPreview)

  accounts.forEach(({ id }) => host.fetching.add(id))
  host.pushToRenderer()

  try {
    for (const account of accounts) {
      if (isCancelled()) {
        break
      }
      if (!host.isCurrentAccount(account.id)) {
        host.fetching.delete(account.id)
        host.cache.delete(account.id)
        host.pushToRenderer()
        continue
      }
      try {
        const { fetchInactiveClaudeAccountUsage } =
          await import('../providers/claude/claude-managed-account-usage')
        if (isCancelled()) {
          break
        }
        const before = host.cache.get(account.id) ?? null
        const startedAt = Date.now()
        const fresh = await fetchInactiveClaudeAccountUsage(account, {
          allowUsagePanelSupplement: host.allowUsagePanelSupplement(),
          networkProxySettings: host.networkProxySettings(),
          readsByHome,
          rejectedTokensByHome: host.rejectedTokens,
          ignoreRejectedTokenHold: force,
          signal
        })
        if (isCancelled()) {
          break
        }
        if (host.isCurrentAccount(account.id)) {
          const current = host.cache.get(account.id) ?? null
          const applied = host.mergeFetch(fresh, before, current, startedAt)
          host.cache.set(account.id, applied)
          host.recordReading(applied, account.id)
        } else {
          host.cache.delete(account.id)
        }
      } catch {
        // Isolate each account's Keychain/network failure so siblings continue.
      }
      host.fetching.delete(account.id)
      host.pushToRenderer()
    }
    if (!isCancelled()) {
      host.setLastFetchAt(Date.now())
    }
  } finally {
    if (host.fetching.size > 0) {
      host.fetching.clear()
      host.pushToRenderer()
    }
    host.finishCycle(controller)
  }
}
