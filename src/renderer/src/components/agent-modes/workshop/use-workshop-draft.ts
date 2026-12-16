import { useState } from 'react'
import { useAppStore } from '@/store'
import { cloneAgentModeProfile } from '../../../../../shared/agent-modes/agent-mode-presets'
import { normalizeAgentModesSettings } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { AgentModeDiffSummary } from '../../../../../shared/agent-modes/agent-mode-architect-types'
import type { AgentModeProfile } from '../../../../../shared/agent-modes/agent-mode-types'

export type WorkshopLastDiff = {
  diff: AgentModeDiffSummary
  /** The AI drafted from nothing: every route is new, so meta badges would only repeat that. */
  fromScratch: boolean
}

export type WorkshopDraftState = {
  /** The saved custom team being edited, as it was when the workshop opened. */
  savedMode: AgentModeProfile | null
  editing: boolean
  draft: AgentModeProfile | null
  lastDiff: WorkshopLastDiff | null
  /** Bumps whenever the whole draft is replaced, so the blueprint replays its reveal. */
  revision: number
  applyAiDraft: (mode: AgentModeProfile, diff: AgentModeDiffSummary, fromScratch: boolean) => void
  editDraft: (update: (draft: AgentModeProfile) => AgentModeProfile) => void
  replaceDraft: (mode: AgentModeProfile) => void
  resetDraft: () => void
}

/** The one live working draft shared by the AI and manual tabs; nothing here persists. */
export function useWorkshopDraft(editingModeId: string | null): WorkshopDraftState {
  const agentModes = useAppStore((s) => s.settings?.agentModes)
  const [savedMode] = useState<AgentModeProfile | null>(() => {
    if (!editingModeId) {
      return null
    }
    const match = normalizeAgentModesSettings(agentModes).modes.find(
      (mode) => mode.id === editingModeId
    )
    return match && !match.builtIn ? cloneAgentModeProfile(match) : null
  })
  const [draft, setDraft] = useState<AgentModeProfile | null>(() =>
    savedMode ? cloneAgentModeProfile(savedMode) : null
  )
  const [lastDiff, setLastDiff] = useState<WorkshopLastDiff | null>(null)
  const [revision, setRevision] = useState(0)

  return {
    savedMode,
    editing: savedMode !== null,
    draft,
    lastDiff,
    revision,
    applyAiDraft: (mode, diff, fromScratch) => {
      setDraft(mode)
      setLastDiff({ diff, fromScratch })
      setRevision((value) => value + 1)
    },
    editDraft: (update) => {
      setDraft((current) => (current ? update(current) : current))
      setLastDiff(null)
    },
    replaceDraft: (mode) => {
      setDraft(mode)
      setLastDiff(null)
      setRevision((value) => value + 1)
    },
    resetDraft: () => {
      setDraft(savedMode ? cloneAgentModeProfile(savedMode) : null)
      setLastDiff(null)
      setRevision((value) => value + 1)
    }
  }
}
