import type { AnimeExpression } from '@/assets/anime/anime-expressions'
import type { AgentListStatus } from '../../../../../shared/agent-status/presentation/agent-list-status'

// An idle agent reads as asleep after this long without a state change.
const SLEEPY_AFTER_MS = 30 * 60 * 1000

/**
 * The chibi expression for an agent row's status; undefined keeps the neutral avatar. Attention and error states win,
 * only a proven completion looks happy, and unread changes nothing (it marks recency, not outcome). Unverifiable rows
 * stay neutral: they prove nothing either way.
 */
export function agentExpressionForStatus(
  status: AgentListStatus,
  { stateStartedAt, now = Date.now() }: { stateStartedAt?: number; now?: number } = {}
): AnimeExpression | undefined {
  switch (status) {
    case 'blocked':
    case 'waiting':
    case 'permission':
    case 'failed':
    case 'interrupted':
    case 'unconfirmed':
      return 'oops'
    case 'working':
    case 'monitoring':
      return 'working'
    case 'done':
      return 'happy'
    case 'idle':
      return stateStartedAt !== undefined &&
        stateStartedAt > 0 &&
        now - stateStartedAt >= SLEEPY_AFTER_MS
        ? 'sleepy'
        : undefined
    case 'unverifiable':
      return undefined
  }
}
