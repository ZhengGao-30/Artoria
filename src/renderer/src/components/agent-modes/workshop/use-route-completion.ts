import { useEffect, useRef, useState } from 'react'
import {
  cancelAgentModeAiAssist,
  newAgentModeAiAssistRequestId,
  requestAgentModeAiAssist
} from '../agent-mode-ai-assist-client'
import type { AgentModeArchitectAdvisorAgent } from '../../../../../shared/agent-modes/agent-mode-architect-types'
import {
  MAX_LONG_TEXT,
  MAX_SHORT_TEXT
} from '../../../../../shared/agent-modes/agent-mode-settings-sanitizer'
import type {
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'

export type RouteCompletionStatus = { kind: 'pending' } | { kind: 'error'; message: string }

type RouteCompletionContext = {
  draft: AgentModeProfile
  availableAgents: readonly string[]
  advisor: AgentModeArchitectAdvisorAgent
  locale: string
  emptyResultMessage: string
  onCompleted: (routeId: string, patch: Pick<AgentModeRouteRule, 'when' | 'instructions'>) => void
}

export type RouteCompletion = {
  statusOf: (routeId: string) => RouteCompletionStatus | undefined
  start: (route: AgentModeRouteRule) => void
  cancel: (routeId: string) => void
}

/** Per-card `complete-route` runs; each card's answer only ever touches that card's when/instructions. */
export function useRouteCompletion(context: RouteCompletionContext): RouteCompletion {
  const [statuses, setStatuses] = useState<Record<string, RouteCompletionStatus>>({})
  const requestsRef = useRef(new Map<string, string>())

  useEffect(() => {
    const requests = requestsRef.current
    return () => {
      for (const requestId of requests.values()) {
        cancelAgentModeAiAssist(requestId)
      }
      requests.clear()
    }
  }, [])

  const setStatus = (routeId: string, status: RouteCompletionStatus | null): void => {
    setStatuses((current) => {
      const next = { ...current }
      if (status) {
        next[routeId] = status
      } else {
        delete next[routeId]
      }
      return next
    })
  }

  const start = async (route: AgentModeRouteRule): Promise<void> => {
    if (requestsRef.current.has(route.id)) {
      return
    }
    const requestId = newAgentModeAiAssistRequestId()
    requestsRef.current.set(route.id, requestId)
    setStatus(route.id, { kind: 'pending' })
    const result = await requestAgentModeAiAssist({
      kind: 'complete-route',
      requestId,
      modeName: context.draft.name.trim().slice(0, MAX_SHORT_TEXT),
      modeDescription: context.draft.description.trim().slice(0, MAX_LONG_TEXT),
      route,
      availableAgents: context.availableAgents,
      advisor: { agent: context.advisor },
      locale: context.locale
    })
    if (requestsRef.current.get(route.id) !== requestId) {
      return
    }
    requestsRef.current.delete(route.id)
    if (result.ok && result.completedRoute) {
      setStatus(route.id, null)
      context.onCompleted(route.id, result.completedRoute)
      return
    }
    if (!result.ok && result.canceled) {
      setStatus(route.id, null)
      return
    }
    setStatus(route.id, {
      kind: 'error',
      message: result.ok ? context.emptyResultMessage : result.error
    })
  }

  return {
    statusOf: (routeId) => statuses[routeId],
    start: (route) => void start(route),
    cancel: (routeId) => {
      const requestId = requestsRef.current.get(routeId)
      requestsRef.current.delete(routeId)
      setStatus(routeId, null)
      if (requestId) {
        cancelAgentModeAiAssist(requestId)
      }
    }
  }
}
