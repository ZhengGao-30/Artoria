import type {
  LaunchAccountProvider,
  LaunchAccountSelectionReason
} from '../../../shared/agent-accounts/launch-account-selection'
import type { StructuredAgentSessionProjectedStatus } from '../../../shared/agent-session/view/structured-agent-session-projection'

export type InFlightAccount = { provider: LaunchAccountProvider; accountId: string }

/** Where dispatch put a launch, and why; a worker's start reports it. */
export type LaunchAccountPlacement = InFlightAccount & {
  worker?: boolean
  reason?: LaunchAccountSelectionReason
  warning?: string
}

/** What a chat's status says about the agent it runs now. */
export type LiveChatAccount = {
  account: InFlightAccount
  /** Asked only for a chat this process never placed: it may read the saved worker row. */
  isWorker: () => boolean
}

type InFlightEntry = InFlightAccount & {
  worker: boolean
  startedAt: number
  /** Terminal handle once the launch has one; until then the entry is a pending launch. */
  handle?: string
  attachedAt?: number
  seenRunning?: boolean
}

/** A launch that never reported a handle stops counting after this. */
const PENDING_TTL_MS = 2 * 60 * 1000
/** A dispatched terminal whose liveness nobody confirmed, or a chat turn whose end nobody reported,
 *  stops counting after this. */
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
/** A dispatched chat that never reported a turn stops counting after this. */
const CHAT_UNSTARTED_TTL_MS = 30 * 60 * 1000
/** A new chat reports itself idle before its first turn starts; that is not the turn's end. */
const CHAT_START_GRACE_MS = 60 * 1000

/** How long a dispatched chat stays on its account: for good, or until its first turn ends. */
type ChatAccountHold = 'kept' | 'first-turn' | 'first-turn-running'

/** Launches auto-dispatch sent to each account on this host, so concurrent launches spread. */
export class LaunchAccountInFlight {
  private readonly entries = new Map<string, InFlightEntry>()
  private readonly dispatchedSessions = new Map<string, ChatAccountHold>()
  /** Each open dispatched or worker chat's account, so its later turns count there too. */
  private readonly chatAccounts = new Map<string, LaunchAccountPlacement>()
  private nextKey = 0
  private readonly listeners = new Set<() => void>()

  markDispatchedSession(
    sessionId: string,
    placement?: LaunchAccountPlacement,
    hold: 'kept' | 'first-turn' = 'kept'
  ): void {
    this.dispatchedSessions.set(sessionId, hold)
    if (placement) {
      this.chatAccounts.set(sessionId, placement)
    }
  }

  isDispatchedSession(sessionId: string): boolean {
    return this.dispatchedSessions.has(sessionId)
  }

  /** Whether the chat stays on its account beyond its first turn. */
  keepsDispatchedAccount(sessionId: string): boolean {
    return this.dispatchedSessions.get(sessionId) === 'kept'
  }

  /** Where dispatch put this chat; undefined when it follows the host's selection. */
  chatPlacement(sessionId: string): LaunchAccountPlacement | undefined {
    return this.chatAccounts.get(sessionId)
  }

  unmarkDispatchedSession(sessionId: string): void {
    this.dispatchedSessions.delete(sessionId)
    this.chatAccounts.delete(sessionId)
    this.releaseByHandle(`${CHAT_INFLIGHT_PREFIX}${sessionId}`)
  }

  /** A turn waiting on the user still runs; a null status means no turn was sent yet. */
  noteChatStatus(
    sessionId: string,
    status: StructuredAgentSessionProjectedStatus | null,
    live?: LiveChatAccount
  ): void {
    if (status === 'idle') {
      this.releaseChatTurn(sessionId)
      this.endFirstTurnHold(sessionId)
    } else if (status !== null) {
      if (this.dispatchedSessions.get(sessionId) === 'first-turn') {
        this.dispatchedSessions.set(sessionId, 'first-turn-running')
      }
      this.markChatWorking(sessionId, Date.now(), live)
    }
  }

  private endFirstTurnHold(sessionId: string): void {
    if (this.dispatchedSessions.get(sessionId) === 'first-turn-running') {
      this.unmarkDispatchedSession(sessionId)
    }
  }

  /** Counts a turn once however often it is reported; a turn after an idle counts again. The
   *  account the agent runs on outranks the one dispatch chose, and a worker counts even when this
   *  process never placed it: after a restart, or as the chat a `/clear` continued into. */
  markChatWorking(sessionId: string, now = Date.now(), live?: LiveChatAccount): void {
    const placed = this.chatAccounts.get(sessionId)
    const worker = placed ? placed.worker === true : live?.isWorker() === true
    if (!placed && !worker) {
      return
    }
    const account = live?.account ?? placed
    if (!account) {
      return
    }
    const { provider, accountId } = account
    const moved = placed?.provider !== provider || placed.accountId !== accountId
    if (moved) {
      this.chatAccounts.set(sessionId, { provider, accountId, worker })
    }
    const handle = `${CHAT_INFLIGHT_PREFIX}${sessionId}`
    const counted = [...this.entries.values()].find((entry) => entry.handle === handle)
    if (counted) {
      counted.seenRunning = true
      if (moved) {
        Object.assign(counted, { provider, accountId })
        this.emit()
      }
      return
    }
    this.entries.set(`launch-${++this.nextKey}`, {
      provider,
      accountId,
      worker,
      startedAt: now,
      handle,
      attachedAt: now,
      seenRunning: true
    })
    this.emit()
  }

  releaseChatTurn(sessionId: string, now = Date.now()): void {
    this.releaseByHandle(
      `${CHAT_INFLIGHT_PREFIX}${sessionId}`,
      (entry) => entry.seenRunning === true || now - entry.startedAt > CHAT_START_GRACE_MS
    )
  }

  /** The chat's status feed closed, so an end it had not reported yet will never come. */
  releaseUnreportedChatTurn(sessionId: string): void {
    this.releaseByHandle(
      `${CHAT_INFLIGHT_PREFIX}${sessionId}`,
      (entry) => entry.seenRunning === true
    )
    this.endFirstTurnHold(sessionId)
  }

  private releaseByHandle(
    handle: string,
    releasable: (entry: InFlightEntry) => boolean = () => true
  ): void {
    let changed = false
    for (const [key, entry] of this.entries) {
      if (entry.handle === handle && releasable(entry) && this.entries.delete(key)) {
        changed = true
      }
    }
    if (changed) {
      this.emit()
    }
  }

  begin(
    provider: LaunchAccountProvider,
    accountId: string,
    now = Date.now(),
    worker = false
  ): string {
    const key = `launch-${++this.nextKey}`
    this.entries.set(key, { provider, accountId, worker, startedAt: now })
    this.emit()
    return key
  }

  /** Re-creates an entry whose pending TTL lapsed during a slow workspace setup. */
  attachHandle(
    key: string,
    handle: string,
    launch: LaunchAccountPlacement,
    now = Date.now()
  ): void {
    if (handle.startsWith(CHAT_INFLIGHT_PREFIX)) {
      this.chatAccounts.set(handle.slice(CHAT_INFLIGHT_PREFIX.length), launch)
    } else {
      // A terminal runs one launch: a resume there takes over the count of the one before.
      this.releaseByHandle(handle)
    }
    const entry = this.entries.get(key)
    if (entry) {
      entry.handle = handle
      entry.attachedAt = now
      return
    }
    const { provider, accountId, worker = false } = launch
    this.entries.set(key, { provider, accountId, worker, startedAt: now, handle, attachedAt: now })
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
        const chatTtl = entry.seenRunning ? RUNNING_TTL_MS : CHAT_UNSTARTED_TTL_MS
        return now - entry.startedAt > chatTtl ? key : null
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
    return this.countEntries((entry) => entry.provider === provider)
  }

  workerCounts(provider: LaunchAccountProvider): Map<string, number> {
    return this.countEntries((entry) => entry.provider === provider && entry.worker)
  }

  private countEntries(counted: (entry: InFlightEntry) => boolean): Map<string, number> {
    const counts = new Map<string, number>()
    for (const entry of this.entries.values()) {
      if (counted(entry)) {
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
