import type { LaunchAccountProvider } from '../../../shared/agent-accounts/launch-account-selection'

type InFlightEntry = {
  provider: LaunchAccountProvider
  accountId: string
  startedAt: number
  /** Terminal handle once the launch has one; until then the entry is a pending launch. */
  handle?: string
  attachedAt?: number
  seenRunning?: boolean
}

/** A launch that never reported a handle stops counting after this. */
const PENDING_TTL_MS = 2 * 60 * 1000
/** A dispatched terminal whose liveness nobody confirmed stops counting after this. */
const RUNNING_TTL_MS = 12 * 60 * 60 * 1000
/** An attached agent may still be booting (or waiting on setup) before it is detectable. */
const STARTUP_GRACE_MS = 5 * 60 * 1000

export type InFlightTerminalProbe = {
  isTerminalRunningAgent: (handle: string) => Promise<boolean>
  /** False once the terminal is gone; throws when it cannot tell. */
  terminalExists: (handle: string) => boolean
}

function terminalMayExist(terminals: InFlightTerminalProbe, handle: string): boolean {
  try {
    return terminals.terminalExists(handle)
  } catch {
    return true
  }
}

export const CHAT_INFLIGHT_PREFIX = 'chat:'
/** Chat sessions bound to a dispatched account by ID. */
const CHAT_TURN_MAX_MS = 30 * 60 * 1000

/** Launches auto-dispatch sent to each account on this host, so concurrent launches spread. */
export class LaunchAccountInFlight {
  private readonly entries = new Map<string, InFlightEntry>()
  private readonly dispatchedSessions = new Set<string>()
  private nextKey = 0
  private readonly listeners = new Set<() => void>()

  markDispatchedSession(sessionId: string): void {
    this.dispatchedSessions.add(sessionId)
  }

  isDispatchedSession(sessionId: string): boolean {
    return this.dispatchedSessions.has(sessionId)
  }

  unmarkDispatchedSession(sessionId: string): void {
    this.dispatchedSessions.delete(sessionId)
    this.releaseByHandle(`${CHAT_INFLIGHT_PREFIX}${sessionId}`)
  }

  releaseChatTurn(sessionId: string): void {
    this.releaseByHandle(`${CHAT_INFLIGHT_PREFIX}${sessionId}`)
  }

  private releaseByHandle(handle: string): void {
    let changed = false
    for (const [key, entry] of this.entries) {
      if (entry.handle === handle && this.entries.delete(key)) {
        changed = true
      }
    }
    if (changed) {
      this.emit()
    }
  }

  begin(provider: LaunchAccountProvider, accountId: string, now = Date.now()): string {
    const key = `launch-${++this.nextKey}`
    this.entries.set(key, { provider, accountId, startedAt: now })
    this.emit()
    return key
  }

  /** Re-creates an entry whose pending TTL lapsed during a slow workspace setup. */
  attachHandle(
    key: string,
    handle: string,
    launch: { provider: LaunchAccountProvider; accountId: string },
    now = Date.now()
  ): void {
    const entry = this.entries.get(key)
    if (entry) {
      entry.handle = handle
      entry.attachedAt = now
      return
    }
    this.entries.set(key, { ...launch, startedAt: now, handle, attachedAt: now })
    this.emit()
  }

  release(key: string): void {
    if (this.entries.delete(key)) {
      this.emit()
    }
  }

  /** Drops entries whose terminal is gone, whose agent stopped, or that outlived their TTL. */
  async prune(terminals: InFlightTerminalProbe, now = Date.now()): Promise<void> {
    const checks = [...this.entries].map(async ([key, entry]) => {
      if (entry.handle?.startsWith(CHAT_INFLIGHT_PREFIX)) {
        return now - entry.startedAt > CHAT_TURN_MAX_MS ? key : null
      }
      const ttl = entry.handle ? RUNNING_TTL_MS : PENDING_TTL_MS
      if (now - entry.startedAt > ttl) {
        return key
      }
      if (!entry.handle) {
        return null
      }
      if (await terminals.isTerminalRunningAgent(entry.handle).catch(() => true)) {
        entry.seenRunning = true
        return null
      }
      // No agent yet is a boot only in a terminal that is still there.
      const booting =
        !entry.seenRunning &&
        now - (entry.attachedAt ?? now) < STARTUP_GRACE_MS &&
        terminalMayExist(terminals, entry.handle)
      return booting ? null : key
    })
    let removed = false
    for (const key of await Promise.all(checks)) {
      if (key !== null && this.entries.delete(key)) {
        removed = true
      }
    }
    if (removed) {
      this.emit()
    }
  }

  counts(provider: LaunchAccountProvider): Map<string, number> {
    const counts = new Map<string, number>()
    for (const entry of this.entries.values()) {
      if (entry.provider === provider) {
        counts.set(entry.accountId, (counts.get(entry.accountId) ?? 0) + 1)
      }
    }
    return counts
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

let instance: LaunchAccountInFlight | undefined

export function getLaunchAccountInFlight(): LaunchAccountInFlight {
  instance ??= new LaunchAccountInFlight()
  return instance
}
