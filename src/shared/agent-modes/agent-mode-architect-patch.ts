// Turns an untrusted AI-drafted team into a valid AgentModeProfile; built-in identity can never move.
import { createNonSecureContextUuid } from '../identifiers/non-secure-context-uuid'
import { isBuiltInAgentModeId } from './agent-mode-ids'
import { AGENT_MODE_SELECTABLE_AGENTS } from './agent-mode-presets'
import {
  MAX_ID,
  MAX_LONG_TEXT,
  MAX_ROUTES_PER_MODE,
  MAX_SHORT_TEXT,
  parseAgentModeEffortLevel,
  parseAgentModePermissionScope
} from './agent-mode-settings-sanitizer'
import { syncQuickActions } from './agent-mode-quick-actions'
import type {
  AgentModeEndpoint,
  AgentModeGuardrails,
  AgentModeProfile,
  AgentModeRouteRule
} from './agent-mode-types'

export { quickActionPromptForRoute, syncQuickActions } from './agent-mode-quick-actions'
export {
  mergeProposedModeIntoSettings,
  type MergeProposedModeResult
} from './agent-mode-architect-merge'

export type ArchitectEndpointCandidate = {
  agent?: string
  model?: string
  effort?: string
  ultracode?: boolean
}

export type ArchitectRouteCandidate = {
  id?: string
  label?: string
  when?: string
  instructions?: string
  permissionScope?: string
  enabled?: boolean
  endpoint?: ArchitectEndpointCandidate
  fallback?: ArchitectEndpointCandidate | null
}

/** A model-drafted mode: every field untrusted and optional. */
export type ArchitectModeCandidate = {
  name?: string
  description?: string
  frontDesk?: ArchitectEndpointCandidate
  supervisorCheckInMinutes?: number
  guardrails?: Partial<Record<string, boolean>>
  routes?: ArchitectRouteCandidate[]
}

export type ApplyModeArchitectPatchInput = {
  /** The mode being edited or refined; null when drafting a brand-new team. */
  base: AgentModeProfile | null
  candidate: ArchitectModeCandidate
  /** 'edit' keeps the base's identity; 'new-custom' always yields a custom team. */
  target: 'edit' | 'new-custom'
  availableAgents: readonly string[]
  locale?: string
  createId?: () => string
}

const SAFE_MODEL_ID = /^[\w.:/@+-]+$/
const GUARDRAIL_KEYS: readonly (keyof AgentModeGuardrails)[] = [
  'singleFrontDeskOnly',
  'blockIdeatorCoreCodeEdits',
  'failFastResearchCode',
  'requireSpecApprovalBeforeCode',
  'independentAuditBeforeRun',
  'interactiveMotionPreviewLoop'
]
const NEW_TEAM_GUARDRAILS: AgentModeGuardrails = {
  singleFrontDeskOnly: true,
  blockIdeatorCoreCodeEdits: false,
  failFastResearchCode: false,
  requireSpecApprovalBeforeCode: true,
  independentAuditBeforeRun: false,
  interactiveMotionPreviewLoop: false
}

function clip(value: string | undefined, max: number): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

function slugify(value: string | undefined, max: number): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '')
}

/** `custom-<slug>-<shortid>`: never a built-in id, short enough for the sanitizer's id cap. */
export function createCustomModeId(
  name: string,
  createId: () => string = createNonSecureContextUuid
): string {
  const slug = slugify(name, 32) || 'team'
  const short =
    createId()
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 6)
      .toLowerCase() || 'x'
  return `custom-${slug}-${short}`
}

/** The agents an AI draft may assign: the caller's list narrowed to known selectable agents. */
export function allowedArchitectAgents(availableAgents: readonly string[]): string[] {
  const known = new Set(AGENT_MODE_SELECTABLE_AGENTS.map((agent) => agent.id))
  const allowed = [...new Set(availableAgents)].filter((agent) => known.has(agent))
  return allowed.length > 0 ? allowed : ['antigravity', 'claude']
}

function fallbackAgentOf(allowed: readonly string[]): string {
  return allowed.includes('antigravity')
    ? 'antigravity'
    : allowed.includes('claude')
      ? 'claude'
      : (allowed[0] ?? 'antigravity')
}

type EndpointContext = { allowed: readonly string[]; notes: string[]; where: string }

function endpointFrom(
  raw: ArchitectEndpointCandidate | undefined,
  base: AgentModeEndpoint,
  ctx: EndpointContext
): AgentModeEndpoint {
  const requested = raw?.agent?.trim().toLowerCase()
  let agent = base.agent
  let rejected = false
  if (requested && requested !== base.agent) {
    if (ctx.allowed.includes(requested)) {
      agent = requested
    } else {
      rejected = true
      agent = ctx.allowed.includes(base.agent) ? base.agent : fallbackAgentOf(ctx.allowed)
      ctx.notes.push(
        `${ctx.where}: "${requested.slice(0, 40)}" is not an available agent; kept ${agent} and its model.`
      )
    }
  }
  let model = agent === base.agent ? base.model : ''
  // A model named for a rejected agent would launch the fallback agent on a model it does not have.
  if (!rejected && typeof raw?.model === 'string') {
    const trimmed = raw.model.trim()
    if (!trimmed || trimmed.toLowerCase() === 'default' || trimmed.toLowerCase() === 'auto') {
      model = ''
    } else if (trimmed.length <= MAX_SHORT_TEXT && SAFE_MODEL_ID.test(trimmed)) {
      model = trimmed
    } else {
      ctx.notes.push(`${ctx.where}: dropped an invalid model id.`)
      model = ''
    }
  }
  return {
    agent,
    model,
    effort: parseAgentModeEffortLevel(raw?.effort, base.effort),
    ultracode: typeof raw?.ultracode === 'boolean' ? raw.ultracode : base.ultracode !== false
  }
}

function uniqueRouteId(
  candidate: ArchitectRouteCandidate,
  index: number,
  used: Set<string>,
  reserved: ReadonlySet<string>
) {
  const slug = slugify(candidate.id, 48) || slugify(candidate.label, 48) || `route-${index + 1}`
  const root = slug.startsWith('route-') ? slug : `route-${slug}`
  let id = root.slice(0, MAX_ID - 4)
  for (let n = 2; used.has(id) || reserved.has(id); n++) {
    id = `${root.slice(0, MAX_ID - 4)}-${n}`
  }
  used.add(id)
  return id
}

function routesFrom(
  candidates: readonly ArchitectRouteCandidate[],
  baseRoutes: readonly AgentModeRouteRule[],
  allowed: readonly string[],
  notes: string[]
): AgentModeRouteRule[] {
  if (candidates.length > MAX_ROUTES_PER_MODE) {
    notes.push(`Only the first ${MAX_ROUTES_PER_MODE} routes were kept.`)
  }
  const baseById = new Map(baseRoutes.map((route) => [route.id, route]))
  // A new route never takes an existing route's id, kept or dropped, so quick actions and the diff stay true.
  const reserved = new Set(baseById.keys())
  const used = new Set<string>()
  const defaultEndpoint: AgentModeEndpoint = {
    agent: fallbackAgentOf(allowed),
    model: '',
    effort: 'xhigh',
    ultracode: true
  }
  const routes: AgentModeRouteRule[] = []
  candidates.slice(0, MAX_ROUTES_PER_MODE).forEach((candidate, index) => {
    const rawId = candidate.id?.trim()
    const existing = rawId && !used.has(rawId) ? baseById.get(rawId) : undefined
    const id = existing ? existing.id : uniqueRouteId(candidate, index, used, reserved)
    used.add(id)
    const label =
      clip(candidate.label, MAX_SHORT_TEXT) ?? existing?.label ?? `Route ${routes.length + 1}`
    const ctx = { allowed, notes, where: label }
    const endpoint = endpointFrom(candidate.endpoint, existing?.endpoint ?? defaultEndpoint, ctx)
    const fallback =
      candidate.fallback === null
        ? null
        : candidate.fallback
          ? endpointFrom(candidate.fallback, existing?.fallback ?? endpoint, ctx)
          : existing
            ? existing.fallback
            : { ...defaultEndpoint }
    routes.push({
      id,
      label,
      when: clip(candidate.when, MAX_LONG_TEXT) ?? existing?.when ?? '',
      endpoint,
      fallback,
      // An unreadable scope on a new route gets the least privilege.
      permissionScope: parseAgentModePermissionScope(
        candidate.permissionScope,
        existing?.permissionScope ?? 'read-only'
      ),
      instructions: clip(candidate.instructions, MAX_LONG_TEXT) ?? existing?.instructions ?? '',
      enabled:
        typeof candidate.enabled === 'boolean' ? candidate.enabled : (existing?.enabled ?? true)
    })
  })
  return routes
}

function guardrailsFrom(
  raw: Partial<Record<string, boolean>> | undefined,
  base: AgentModeGuardrails
): AgentModeGuardrails {
  const next = { ...base }
  for (const key of GUARDRAIL_KEYS) {
    const flag = raw?.[key]
    if (typeof flag === 'boolean') {
      next[key] = flag
    }
  }
  return next
}

export function applyModeArchitectPatch(input: ApplyModeArchitectPatchInput): {
  mode: AgentModeProfile
  notes: string[]
} {
  const { base, candidate } = input
  const notes: string[] = []
  const allowed = allowedArchitectAgents(input.availableAgents)
  const keepsIdentity =
    base !== null &&
    (input.target === 'edit' || (!base.builtIn && base.kind === 'custom')) &&
    !(input.target === 'new-custom' && isBuiltInAgentModeId(base.id))
  const name =
    keepsIdentity && base.builtIn
      ? base.name
      : (clip(candidate.name, MAX_SHORT_TEXT) ?? base?.name ?? 'Custom Team')
  const id = keepsIdentity ? base.id : createCustomModeId(name, input.createId)
  const routes = candidate.routes
    ? routesFrom(candidate.routes, base?.routes ?? [], allowed, notes)
    : (base?.routes.map((route) => ({ ...route })) ?? [])
  const rawCheckIn = candidate.supervisorCheckInMinutes
  const mode: AgentModeProfile = {
    id,
    name,
    description: clip(candidate.description, MAX_LONG_TEXT) ?? base?.description ?? '',
    kind: keepsIdentity ? base.kind : 'custom',
    builtIn: keepsIdentity ? base.builtIn : false,
    frontDesk: endpointFrom(
      candidate.frontDesk,
      base?.frontDesk ?? {
        agent: fallbackAgentOf(allowed),
        model: '',
        effort: 'xhigh',
        ultracode: true
      },
      { allowed, notes, where: 'Front-Desk' }
    ),
    routes,
    guardrails: guardrailsFrom(candidate.guardrails, base?.guardrails ?? NEW_TEAM_GUARDRAILS),
    quickActions: syncQuickActions(base?.quickActions ?? [], routes, input.locale),
    supervisorCheckInMinutes:
      typeof rawCheckIn === 'number' && Number.isFinite(rawCheckIn)
        ? Math.max(0, Math.min(120, Math.round(rawCheckIn)))
        : (base?.supervisorCheckInMinutes ?? 5)
  }
  return { mode, notes }
}
