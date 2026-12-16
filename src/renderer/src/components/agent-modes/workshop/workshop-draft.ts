import {
  createCustomModeId,
  syncQuickActions
} from '../../../../../shared/agent-modes/agent-mode-architect-patch'
import { isBuiltInAgentModeId } from '../../../../../shared/agent-modes/agent-mode-ids'
import {
  cloneAgentModeProfile,
  getBuiltInAgentMode
} from '../../../../../shared/agent-modes/agent-mode-presets'
import type {
  AgentModeEndpoint,
  AgentModeGuardrails,
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'

export const WORKSHOP_CHECK_IN_OPTIONS = [0, 2, 5, 10, 15, 30] as const

export const WORKSHOP_GUARDRAIL_KEYS: readonly (keyof AgentModeGuardrails)[] = [
  'singleFrontDeskOnly',
  'blockIdeatorCoreCodeEdits',
  'failFastResearchCode',
  'requireSpecApprovalBeforeCode',
  'independentAuditBeforeRun',
  'interactiveMotionPreviewLoop'
]

export function defaultWorkshopEndpoint(): AgentModeEndpoint {
  return { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true }
}

export function createBlankDraft(): AgentModeProfile {
  return {
    id: createCustomModeId('team'),
    name: '',
    description: '',
    kind: 'custom',
    builtIn: false,
    frontDesk: defaultWorkshopEndpoint(),
    routes: [],
    guardrails: {
      singleFrontDeskOnly: true,
      blockIdeatorCoreCodeEdits: false,
      failFastResearchCode: false,
      requireSpecApprovalBeforeCode: true,
      independentAuditBeforeRun: false,
      interactiveMotionPreviewLoop: false
    },
    quickActions: [],
    supervisorCheckInMinutes: 5
  }
}

/** A custom team seeded from a built-in bay; it never keeps the built-in identity. */
export function createCopyDraft(builtInId: string, name: string): AgentModeProfile | null {
  const source = getBuiltInAgentMode(builtInId)
  if (!source) {
    return null
  }
  return {
    ...cloneAgentModeProfile(source),
    id: createCustomModeId(builtInId === 'engineering' ? 'engineering-copy' : 'research-copy'),
    name,
    kind: 'custom',
    builtIn: false
  }
}

export function newWorkshopRouteId(routes: readonly AgentModeRouteRule[]): string {
  const used = new Set(routes.map((route) => route.id))
  let stamp = Date.now()
  let id = `route-${stamp.toString(36)}`
  while (used.has(id)) {
    stamp += 1
    id = `route-${stamp.toString(36)}`
  }
  return id
}

export function createWorkshopRoute(
  routes: readonly AgentModeRouteRule[],
  label: string
): AgentModeRouteRule {
  return {
    id: newWorkshopRouteId(routes),
    label,
    when: '',
    endpoint: defaultWorkshopEndpoint(),
    fallback: defaultWorkshopEndpoint(),
    permissionScope: 'read-only',
    instructions: '',
    enabled: true
  }
}

/** The shape both confirm buttons persist: a custom team with quick actions matching its routes. */
export function finalizeWorkshopDraft(draft: AgentModeProfile, locale: string): AgentModeProfile {
  const name = draft.name.trim()
  return {
    ...draft,
    id: isBuiltInAgentModeId(draft.id) ? createCustomModeId(name) : draft.id,
    name,
    description: draft.description.trim(),
    kind: 'custom',
    builtIn: false,
    quickActions: syncQuickActions(draft.quickActions, draft.routes, locale)
  }
}

export function workshopDraftAgents(draft: AgentModeProfile | null): string[] {
  if (!draft) {
    return []
  }
  return [draft.frontDesk.agent, ...draft.routes.map((route) => route.endpoint.agent)]
}
