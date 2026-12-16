// Contract for the tool-free AI team architect: it only drafts AgentModeProfile data, never writes settings.
import type { AgentModeProfile, AgentModeRouteRule } from './agent-mode-types'

/** The only providers whose CLIs enforce a verified `toolFree` sandbox for text tasks. */
export const AGENT_MODE_ARCHITECT_ADVISOR_AGENTS = ['antigravity', 'claude'] as const

export type AgentModeArchitectAdvisorAgent = (typeof AGENT_MODE_ARCHITECT_ADVISOR_AGENTS)[number]

export const AGENT_MODE_ARCHITECT_TIMEOUT_MS = 45_000

export const AGENT_MODE_ARCHITECT_MAX_MESSAGES = 24
export const AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH = 4000

export type AgentModeArchitectAdvisor = {
  agent: AgentModeArchitectAdvisorAgent
  model?: string
}

export type AgentModeArchitectMessage = {
  role: 'user' | 'assistant'
  content: string
}

export type AgentModeArchitectModelCatalog = Record<
  string,
  readonly { id: string; label: string }[]
>

export type AgentModeArchitectRequest =
  | {
      kind: 'build-team'
      requestId: string
      messages: AgentModeArchitectMessage[]
      currentDraft?: AgentModeProfile | null
      availableAgents: readonly string[]
      modelsByAgent?: AgentModeArchitectModelCatalog
      advisor?: AgentModeArchitectAdvisor
      locale?: string
    }
  | {
      kind: 'edit-mode'
      requestId: string
      mode: AgentModeProfile
      instruction: string
      availableAgents: readonly string[]
      modelsByAgent?: AgentModeArchitectModelCatalog
      advisor?: AgentModeArchitectAdvisor
      locale?: string
    }
  | {
      kind: 'complete-route'
      requestId: string
      modeName: string
      modeDescription: string
      route: AgentModeRouteRule
      availableAgents: readonly string[]
      advisor?: AgentModeArchitectAdvisor
      locale?: string
    }

export type AgentModeRouteDiff = {
  kind: 'added' | 'modified' | 'removed'
  routeId: string
  label: string
  before?: AgentModeRouteRule
  after?: AgentModeRouteRule
  changedFields?: string[]
}

export type AgentModeDiffSummary = {
  metaChanged: boolean
  frontDeskChanged: boolean
  checkInChanged: boolean
  guardrailsChanged: boolean
  routes: AgentModeRouteDiff[]
}

export type AgentModeArchitectResult =
  | {
      ok: true
      reply: string
      summary: string
      proposedMode?: AgentModeProfile
      completedRoute?: Pick<AgentModeRouteRule, 'when' | 'instructions'>
      diff?: AgentModeDiffSummary
      advisorUsed: string
      elapsedMs: number
    }
  | { ok: false; error: string; canceled?: boolean }

export function isAgentModeArchitectAdvisorAgent(
  value: unknown
): value is AgentModeArchitectAdvisorAgent {
  return AGENT_MODE_ARCHITECT_ADVISOR_AGENTS.some((agent) => agent === value)
}
