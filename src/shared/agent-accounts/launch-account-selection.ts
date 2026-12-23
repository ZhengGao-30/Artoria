/** Picks which saved account a fresh agent launch runs under, from quota headroom and load.
 *  Pure: callers gather candidates (saved order, usage, in-flight count) on the execution host. */

export const LAUNCH_ACCOUNT_PROVIDERS = ['claude', 'codex', 'gemini'] as const
export type LaunchAccountProvider = (typeof LAUNCH_ACCOUNT_PROVIDERS)[number]

export const LAUNCH_ACCOUNT_AUTO = 'auto'

export type LaunchAccountUnusableReason =
  | 'paused'
  | 'needs-sign-in'
  | 'signed-out'
  | 'unknown-credentials'
  | 'limited'

export type LaunchAccountUsage = {
  /** Percent used of the 5-hour window; null when the provider reported none. */
  sessionUsedPercent: number | null
  weeklyUsedPercent: number | null
  /** When the reading was taken; stale readings rank as unknown. */
  updatedAt: number
}

export type LaunchAccountCandidate = {
  id: string
  email: string | null
  unusable?: LaunchAccountUnusableReason
  usage: LaunchAccountUsage | null
  inFlight: number
  /** How many of those launches are workers; absent means none. */
  workers?: number
}

export type LaunchAccountSelectionInput = {
  /** Saved order; the round-robin and final tie-break follow it. */
  candidates: readonly LaunchAccountCandidate[]
  /** `auto`, an account id or an email. Absent follows `autoDispatch`. */
  requested?: string
  autoDispatch: boolean
  /** A worker goes where the fewest workers are, however busy the person's own agents keep it. */
  forWorker?: boolean
  preferredAccountId?: string | null
  now: number
  staleAfterMs?: number
  /** Rotates ties among accounts with no fresh usage. */
  roundRobinCursor?: number
}

export type LaunchAccountSelectionReason =
  | 'requested'
  | 'preferred'
  | 'headroom'
  | 'least-loaded'
  | 'only-usable'

export type LaunchAccountSelection =
  | { kind: 'account'; accountId: string; reason: LaunchAccountSelectionReason; warning?: string }
  /** Leave the launch on the host's selected account. */
  | { kind: 'host-selection'; why: 'auto-off' | 'none-usable' | 'single-account' }
  | { kind: 'refused'; message: string }

export const LAUNCH_ACCOUNT_STALE_AFTER_MS = 15 * 60 * 1000
/** An account this close to a limit loses its preference and ranks behind every other one. */
export const PREFERRED_MIN_HEADROOM = 10
const UNKNOWN_HEADROOM = 50

function leftPercent(used: number | null): number {
  return used === null ? 100 : Math.max(0, 100 - used)
}

/** Headroom on the tighter window: a fresh 5h window is worth little when the week is spent. */
export function launchAccountHeadroom(
  usage: LaunchAccountUsage | null,
  now: number,
  staleAfterMs = LAUNCH_ACCOUNT_STALE_AFTER_MS
): { primary: number; weekly: number; fresh: boolean } {
  if (!usage || now - usage.updatedAt > staleAfterMs) {
    return { primary: UNKNOWN_HEADROOM, weekly: UNKNOWN_HEADROOM, fresh: false }
  }
  const weekly = leftPercent(usage.weeklyUsedPercent)
  return { primary: Math.min(leftPercent(usage.sessionUsedPercent), weekly), weekly, fresh: true }
}

function findRequested(
  candidates: readonly LaunchAccountCandidate[],
  requested: string
): LaunchAccountCandidate[] {
  const byId = candidates.find((candidate) => candidate.id === requested.trim())
  if (byId) {
    return [byId]
  }
  const wanted = requested.trim().toLowerCase()
  return candidates.filter((candidate) => candidate.email?.toLowerCase() === wanted)
}

function pickRequested(
  candidates: readonly LaunchAccountCandidate[],
  requested: string
): LaunchAccountSelection {
  const matches = findRequested(candidates, requested)
  const match = matches[0]
  if (!match) {
    return { kind: 'refused', message: `No saved account matches "${requested}".` }
  }
  if (matches.length > 1) {
    // Codex keeps one login per workspace, so one email can name several accounts.
    return {
      kind: 'refused',
      message: `Several saved accounts use ${requested}; pass one of their ids instead: ${matches.map((entry) => entry.id).join(', ')}.`
    }
  }
  // Named as the caller named it, so a pick by id never puts the account's email in a reply.
  if (match.unusable === 'needs-sign-in' || match.unusable === 'signed-out') {
    return { kind: 'refused', message: `Account ${requested} needs to sign in again.` }
  }
  if (match.unusable === 'unknown-credentials') {
    return { kind: 'refused', message: `Account ${requested} has no usable login.` }
  }
  return {
    kind: 'account',
    accountId: match.id,
    reason: 'requested',
    ...(match.unusable === 'limited' || match.unusable === 'paused'
      ? { warning: `Account ${requested} is ${match.unusable}; launching anyway.` }
      : {})
  }
}

export function selectAccountForLaunch(input: LaunchAccountSelectionInput): LaunchAccountSelection {
  const { candidates, now } = input
  const requested = input.requested?.trim()
  if (requested && requested.toLowerCase() !== LAUNCH_ACCOUNT_AUTO) {
    return pickRequested(candidates, requested)
  }
  if (!requested && !input.autoDispatch) {
    return { kind: 'host-selection', why: 'auto-off' }
  }
  const usable = candidates.filter((candidate) => !candidate.unusable)
  if (usable.length === 0) {
    return { kind: 'host-selection', why: 'none-usable' }
  }
  if (candidates.length === 1) {
    return { kind: 'host-selection', why: 'single-account' }
  }
  if (usable.length === 1) {
    return { kind: 'account', accountId: usable[0].id, reason: 'only-usable' }
  }
  const staleAfterMs = input.staleAfterMs ?? LAUNCH_ACCOUNT_STALE_AFTER_MS
  const ranked = usable.map((candidate, order) => {
    const headroom = launchAccountHeadroom(candidate.usage, now, staleAfterMs)
    return {
      candidate,
      order,
      ...headroom,
      workers: input.forWorker ? (candidate.workers ?? 0) : 0,
      healthy: !headroom.fresh || headroom.primary > PREFERRED_MIN_HEADROOM
    }
  })
  const byLoad = (a: (typeof ranked)[number], b: (typeof ranked)[number]): number =>
    a.workers - b.workers || a.candidate.inFlight - b.candidate.inFlight
  const preferred = ranked.find((entry) => entry.candidate.id === input.preferredAccountId)
  if (
    preferred &&
    preferred.primary > PREFERRED_MIN_HEADROOM &&
    preferred.candidate.inFlight === 0
  ) {
    return { kind: 'account', accountId: preferred.candidate.id, reason: 'preferred' }
  }
  if (!ranked.some((entry) => entry.fresh)) {
    // No usage to go on: least-loaded first, rotating ties so repeated launches take turns.
    const start = Math.abs(input.roundRobinCursor ?? 0) % ranked.length
    const rotated = [...ranked.slice(start), ...ranked.slice(0, start)]
    const least = rotated.reduce((best, entry) => (byLoad(entry, best) < 0 ? entry : best))
    return { kind: 'account', accountId: least.candidate.id, reason: 'least-loaded' }
  }
  // Load outranks headroom, so concurrent launches each take their own account before any repeats.
  const best = [...ranked].sort(
    (a, b) =>
      Number(b.healthy) - Number(a.healthy) ||
      byLoad(a, b) ||
      b.primary - a.primary ||
      b.weekly - a.weekly ||
      a.order - b.order
  )[0]
  return { kind: 'account', accountId: best.candidate.id, reason: 'headroom' }
}
