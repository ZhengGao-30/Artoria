import type { AgentStatusState } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import type { AnimeAvatarId } from '@/assets/anime/anime-assets'

export const KNIGHTS = ['claude', 'gpt', 'gemini', 'grok', 'deepseek', 'kimi'] as const
export type Knight = (typeof KNIGHTS)[number]
export type KnightStatus = 'working' | 'done' | 'idle'

/** The CLI each knight starts with from the crew strip. */
export const KNIGHT_AGENT: Record<Knight, TuiAgent> = {
  claude: 'claude',
  gpt: 'codex',
  gemini: 'gemini',
  grok: 'grok',
  deepseek: 'dsh',
  kimi: 'kimi'
}

const KNIGHT_FOR_AVATAR: Partial<Record<AnimeAvatarId, Knight>> = {
  'avatar-claude': 'claude',
  'avatar-gpt': 'gpt',
  'avatar-gemini': 'gemini',
  'avatar-grok': 'grok',
  'avatar-deepseek': 'deepseek',
  'avatar-kimi': 'kimi'
}

export function knightForAvatar(avatar: AnimeAvatarId): Knight | null {
  return KNIGHT_FOR_AVATAR[avatar] ?? null
}

/**
 * Each knight's status from her live sessions: working wins over finished, finished over idle. Blocked and waiting
 * sessions count as working (she is on a task that needs you), so the strip never calls a busy knight idle.
 */
export function crewStatus(
  sessions: Iterable<{ knight: Knight | null; state: AgentStatusState }>
): Record<Knight, KnightStatus> {
  const status: Record<Knight, KnightStatus> = {
    claude: 'idle',
    gpt: 'idle',
    gemini: 'idle',
    grok: 'idle',
    deepseek: 'idle',
    kimi: 'idle'
  }
  for (const { knight, state } of sessions) {
    if (!knight) {
      continue
    }
    if (state === 'done') {
      if (status[knight] === 'idle') {
        status[knight] = 'done'
      }
    } else {
      status[knight] = 'working'
    }
  }
  return status
}
