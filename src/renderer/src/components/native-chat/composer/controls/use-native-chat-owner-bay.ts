import { useContext, useMemo } from 'react'
import { useAppStore } from '@/store'
import {
  ENGINEERING_MODE_ID,
  isBuiltInAgentModeId,
  RESEARCH_MODE_ID
} from '../../../../../../shared/agent-modes/agent-mode-ids'
import { normalizeAgentModesSettings } from '../../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import { getRepoIdFromWorktreeId } from '../../../../../../shared/worktree/id'
import { NativeChatOwnerContext } from '../../native-chat-stage-agent'

export type NativeChatOwnerBay =
  | { kind: 'research' }
  | { kind: 'engineering' }
  | { kind: 'custom'; modeId: string; name: string }

const RESEARCH_BAY: NativeChatOwnerBay = { kind: 'research' }
const ENGINEERING_BAY: NativeChatOwnerBay = { kind: 'engineering' }

/**
 * The mode of this chat's own project: a built-in bay or a custom team, null when unbound or bound to a deleted mode.
 * A known owner never borrows the active workspace's (the floating workspace has none).
 */
export function useNativeChatOwnerBay(): NativeChatOwnerBay | null {
  const owner = useContext(NativeChatOwnerContext)
  const modeId = useAppStore((s) => {
    const worktreeId = owner ? owner.worktreeId : s.activeWorktreeId
    const repoId = owner?.repoId ?? (worktreeId ? getRepoIdFromWorktreeId(worktreeId) : null)
    return (repoId ? s.settings?.agentModeProjectBindings?.[repoId] : null) ?? null
  })
  // Only a custom binding needs the saved modes, so built-in chats skip their writes.
  const rawModes = useAppStore((s) =>
    modeId && !isBuiltInAgentModeId(modeId) ? s.settings?.agentModes : undefined
  )
  return useMemo((): NativeChatOwnerBay | null => {
    if (modeId === RESEARCH_MODE_ID) {
      return RESEARCH_BAY
    }
    if (modeId === ENGINEERING_MODE_ID) {
      return ENGINEERING_BAY
    }
    const mode = modeId
      ? normalizeAgentModesSettings(rawModes).modes.find((m) => m.id === modeId)
      : undefined
    return mode ? { kind: 'custom', modeId: mode.id, name: mode.name } : null
  }, [modeId, rawModes])
}
