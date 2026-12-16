import { useEffect, useRef, useState } from 'react'
import {
  cancelAgentModeAiAssist,
  newAgentModeAiAssistRequestId,
  requestAgentModeAiAssist
} from '../agent-mode-ai-assist-client'
import { computeAgentModeDiff } from '../../../../../shared/agent-modes/agent-mode-architect-diff'
import {
  AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH,
  AGENT_MODE_ARCHITECT_MAX_MESSAGES,
  type AgentModeArchitectAdvisorAgent,
  type AgentModeArchitectMessage,
  type AgentModeArchitectModelCatalog,
  type AgentModeDiffSummary
} from '../../../../../shared/agent-modes/agent-mode-architect-types'
import type { AgentModeProfile } from '../../../../../shared/agent-modes/agent-mode-types'

export type WorkshopChatEntry = {
  id: number
  role: 'user' | 'assistant'
  content: string
  summary?: string
}

export type WorkshopChatContext = {
  draft: AgentModeProfile | null
  availableAgents: readonly string[]
  modelsByAgent: AgentModeArchitectModelCatalog
  advisor: AgentModeArchitectAdvisorAgent
  locale: string
  /** Shown instead of applying a proposal when the draft changed while the request ran. */
  staleDraftNote: string
  onProposal: (mode: AgentModeProfile, diff: AgentModeDiffSummary, fromScratch: boolean) => void
}

export type WorkshopArchitectChat = {
  entries: WorkshopChatEntry[]
  pending: boolean
  error: string | null
  send: (text: string) => boolean
  retry: () => void
  cancel: () => void
  clear: () => void
}

function toArchitectMessages(entries: readonly WorkshopChatEntry[]): AgentModeArchitectMessage[] {
  return entries.slice(-AGENT_MODE_ARCHITECT_MAX_MESSAGES).map((entry) => ({
    role: entry.role,
    content: entry.content.slice(0, AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH)
  }))
}

/** Multi-turn `build-team` drafting; results only ever reach the caller's draft, never settings. */
export function useWorkshopArchitectChat(context: WorkshopChatContext): WorkshopArchitectChat {
  const [entries, setEntries] = useState<WorkshopChatEntry[]>([])
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pendingRef = useRef<string | null>(null)
  const nextIdRef = useRef(1)
  const draftRef = useRef(context.draft)
  useEffect(() => {
    draftRef.current = context.draft
  })

  // Closing the workshop mid-flight cancels the advisor run; a late answer is then ignored.
  useEffect(
    () => () => {
      const requestId = pendingRef.current
      pendingRef.current = null
      if (requestId) {
        cancelAgentModeAiAssist(requestId)
      }
    },
    []
  )

  const run = async (history: WorkshopChatEntry[]): Promise<void> => {
    const requestId = newAgentModeAiAssistRequestId()
    const baseDraft = context.draft
    pendingRef.current = requestId
    setPendingId(requestId)
    setError(null)
    const result = await requestAgentModeAiAssist({
      kind: 'build-team',
      requestId,
      messages: toArchitectMessages(history),
      currentDraft: baseDraft,
      availableAgents: context.availableAgents,
      modelsByAgent: context.modelsByAgent,
      advisor: { agent: context.advisor },
      locale: context.locale
    })
    if (pendingRef.current !== requestId) {
      return
    }
    pendingRef.current = null
    setPendingId(null)
    if (!result.ok) {
      if (!result.canceled) {
        setError(result.error)
      }
      return
    }
    const proposed = result.proposedMode
    // A proposal built from an older draft would silently drop manual edits made meanwhile.
    const stale = Boolean(proposed) && draftRef.current !== baseDraft
    setEntries((current) => [
      ...current,
      {
        id: nextIdRef.current++,
        role: 'assistant',
        content: result.reply,
        summary: stale ? context.staleDraftNote : result.summary || undefined
      }
    ])
    if (proposed && !stale) {
      context.onProposal(
        proposed,
        result.diff ?? computeAgentModeDiff(baseDraft, proposed),
        baseDraft === null
      )
    }
  }

  const cancel = (): void => {
    const requestId = pendingRef.current
    pendingRef.current = null
    setPendingId(null)
    if (requestId) {
      cancelAgentModeAiAssist(requestId)
    }
  }

  return {
    entries,
    pending: pendingId !== null,
    error,
    send: (text) => {
      const content = text.trim()
      if (!content || pendingRef.current) {
        return false
      }
      const history: WorkshopChatEntry[] = [
        ...entries,
        { id: nextIdRef.current++, role: 'user', content }
      ]
      setEntries(history)
      void run(history)
      return true
    },
    retry: () => {
      if (!pendingRef.current && entries.at(-1)?.role === 'user') {
        void run(entries)
      }
    },
    cancel,
    clear: () => {
      cancel()
      setEntries([])
      setError(null)
    }
  }
}
