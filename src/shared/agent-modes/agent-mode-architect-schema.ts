// Boundary checks for the AI team architect: the renderer's request and the model's raw JSON answer.
import { z } from 'zod'
import type { ArchitectModeCandidate, ArchitectRouteCandidate } from './agent-mode-architect-patch'
import {
  AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH,
  AGENT_MODE_ARCHITECT_MAX_MESSAGES,
  isAgentModeArchitectAdvisorAgent,
  type AgentModeArchitectRequest
} from './agent-mode-architect-types'
import {
  MAX_LONG_TEXT,
  MAX_SHORT_TEXT,
  sanitizeAgentModeProfile,
  sanitizeAgentModeRouteRule
} from './agent-mode-settings-sanitizer'

export type {
  AgentModeArchitectAdvisor,
  AgentModeArchitectMessage,
  AgentModeArchitectRequest,
  AgentModeArchitectResult,
  AgentModeDiffSummary
} from './agent-mode-architect-types'
export {
  applyModeArchitectPatch,
  mergeProposedModeIntoSettings
} from './agent-mode-architect-patch'
export { computeAgentModeDiff, isEmptyAgentModeDiff } from './agent-mode-architect-diff'
export {
  buildModeEditPrompt,
  buildRouteCompletionPrompt,
  buildTeamArchitectPrompt
} from './agent-mode-architect-prompts'

const MAX_RAW_OUTPUT = 200_000
const MAX_JSON_CANDIDATES = 24

const agentList = z.array(z.string().max(64)).max(64)
const advisor = z.object({ agent: z.string().max(64), model: z.string().max(160).optional() })
const modelCatalog = z
  .record(
    z.string().max(64),
    z.array(z.object({ id: z.string().max(160), label: z.string().max(160) })).max(200)
  )
  .optional()
const requestBase = {
  requestId: z.string().min(1).max(128),
  availableAgents: agentList,
  advisor: advisor.optional(),
  locale: z.string().max(35).optional()
}
const requestSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('build-team'),
    ...requestBase,
    messages: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH)
        })
      )
      .min(1)
      .max(AGENT_MODE_ARCHITECT_MAX_MESSAGES),
    currentDraft: z.unknown().optional(),
    modelsByAgent: modelCatalog
  }),
  z.object({
    kind: z.literal('edit-mode'),
    ...requestBase,
    mode: z.unknown(),
    instruction: z.string().trim().min(1).max(AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH),
    modelsByAgent: modelCatalog
  }),
  z.object({
    kind: z.literal('complete-route'),
    ...requestBase,
    modeName: z.string().max(MAX_SHORT_TEXT),
    modeDescription: z.string().max(MAX_LONG_TEXT),
    route: z.unknown()
  })
])

export type ParsedArchitectRequest =
  | { ok: true; request: AgentModeArchitectRequest }
  | { ok: false; error: string }

/** Validates an IPC payload; profiles go through the settings sanitizer, unknown advisors are dropped. */
export function parseAgentModeArchitectRequest(input: unknown): ParsedArchitectRequest {
  const parsed = requestSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: 'The AI assistant request was malformed.' }
  }
  const data = parsed.data
  const advisorChoice =
    data.advisor && isAgentModeArchitectAdvisorAgent(data.advisor.agent)
      ? {
          agent: data.advisor.agent,
          ...(data.advisor.model?.trim() ? { model: data.advisor.model.trim() } : {})
        }
      : undefined
  const common = {
    requestId: data.requestId,
    availableAgents: data.availableAgents,
    ...(advisorChoice ? { advisor: advisorChoice } : {}),
    ...(data.locale ? { locale: data.locale } : {})
  }
  if (data.kind === 'build-team') {
    const draft = data.currentDraft == null ? null : sanitizeAgentModeProfile(data.currentDraft)
    return {
      ok: true,
      request: {
        kind: 'build-team',
        ...common,
        messages: data.messages,
        currentDraft: draft,
        ...(data.modelsByAgent ? { modelsByAgent: data.modelsByAgent } : {})
      }
    }
  }
  if (data.kind === 'edit-mode') {
    const mode = sanitizeAgentModeProfile(data.mode)
    if (!mode) {
      return { ok: false, error: 'The mode to edit was malformed.' }
    }
    return {
      ok: true,
      request: {
        kind: 'edit-mode',
        ...common,
        mode,
        instruction: data.instruction,
        ...(data.modelsByAgent ? { modelsByAgent: data.modelsByAgent } : {})
      }
    }
  }
  const route = sanitizeAgentModeRouteRule(data.route, 0)
  if (!route) {
    return { ok: false, error: 'The route to complete was malformed.' }
  }
  return {
    ok: true,
    request: {
      kind: 'complete-route',
      ...common,
      modeName: data.modeName,
      modeDescription: data.modeDescription,
      route
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function tryParseObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text.trim())
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Index of the `}` closing the object opened at `start`, honoring strings and escapes; -1 when unbalanced. */
function balancedObjectEnd(text: string, start: number): number {
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const char = text[i]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '"') {
        inString = false
      }
      continue
    }
    if (char === '"') {
      inString = true
    } else if (char === '{') {
      depth++
    } else if (char === '}') {
      depth--
      if (depth === 0) {
        return i
      }
    }
  }
  return -1
}

/**
 * The first JSON object in a model answer that `accept` takes: fenced ```json blocks first, then each balanced
 * `{…}` in turn, so stray braces or small examples in prose never hide the real answer. Never throws.
 */
export function extractArchitectJson(
  raw: string,
  accept: (value: Record<string, unknown>) => boolean = () => true
): Record<string, unknown> | null {
  if (typeof raw !== 'string') {
    return null
  }
  const text = raw.slice(0, MAX_RAW_OUTPUT)
  for (const match of text.matchAll(/```[a-zA-Z]*[^\S\n]*\n?([\s\S]*?)```/g)) {
    const parsed = tryParseObject(match[1] ?? '')
    if (parsed && accept(parsed)) {
      return parsed
    }
  }
  let start = text.indexOf('{')
  for (let attempts = 0; start !== -1 && attempts < MAX_JSON_CANDIDATES; attempts++) {
    const end = balancedObjectEnd(text, start)
    const parsed = end === -1 ? null : tryParseObject(text.slice(start, end + 1))
    if (parsed && accept(parsed)) {
      return parsed
    }
    start = text.indexOf('{', start + 1)
  }
  return null
}

const isModeAnswer = (value: Record<string, unknown>): boolean =>
  isRecord(value.mode) || Array.isArray(value.routes)
const isRouteAnswer = (value: Record<string, unknown>): boolean =>
  isRecord(value.route) || 'when' in value || 'instructions' in value

const optionalText = z.string().optional().catch(undefined)
const optionalBool = z.boolean().optional().catch(undefined)
const endpointCandidate = z.object({
  agent: optionalText,
  model: optionalText,
  effort: optionalText,
  ultracode: optionalBool
})
const routeCandidate = z.object({
  id: optionalText,
  label: optionalText,
  when: optionalText,
  instructions: optionalText,
  permissionScope: optionalText,
  enabled: optionalBool,
  endpoint: endpointCandidate.optional().catch(undefined),
  fallback: endpointCandidate.nullable().optional().catch(undefined)
})
const modeCandidate = z.object({
  name: optionalText,
  description: optionalText,
  frontDesk: endpointCandidate.optional().catch(undefined),
  supervisorCheckInMinutes: z.coerce.number().optional().catch(undefined),
  guardrails: z.record(z.string(), z.unknown()).optional().catch(undefined),
  routes: z.array(z.unknown()).optional().catch(undefined)
})

function replyText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export type ParsedArchitectModeOutput =
  | { ok: true; reply: string; summary: string; candidate: ArchitectModeCandidate }
  | { ok: false; error: string }

/** The model's team draft as an untrusted candidate; every field is re-checked by the patch step. */
export function parseArchitectModeOutput(raw: string): ParsedArchitectModeOutput {
  const json = extractArchitectJson(raw, isModeAnswer)
  if (!json) {
    return { ok: false, error: 'The AI reply had no valid team draft JSON. Try again or rephrase.' }
  }
  const source = isRecord(json.mode) ? json.mode : Array.isArray(json.routes) ? json : null
  const parsed = source ? modeCandidate.safeParse(source) : null
  if (!parsed?.success) {
    return { ok: false, error: 'The AI reply did not contain a team draft. Try again.' }
  }
  const { guardrails, routes, ...rest } = parsed.data
  const candidate: ArchitectModeCandidate = { ...rest }
  if (guardrails) {
    candidate.guardrails = Object.fromEntries(
      Object.entries(guardrails).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === 'boolean'
      )
    )
  }
  if (routes) {
    candidate.routes = routes.flatMap((entry): ArchitectRouteCandidate[] => {
      const route = isRecord(entry) ? routeCandidate.safeParse(entry) : null
      return route?.success ? [route.data] : []
    })
  }
  return {
    ok: true,
    reply: replyText(json.reply, MAX_LONG_TEXT),
    summary: replyText(json.summary, 400),
    candidate
  }
}

export type ParsedRouteCompletionOutput =
  | { ok: true; reply: string; summary: string; when: string; instructions: string }
  | { ok: false; error: string }

export function parseRouteCompletionOutput(raw: string): ParsedRouteCompletionOutput {
  const json = extractArchitectJson(raw, isRouteAnswer)
  if (!json) {
    return { ok: false, error: 'The AI reply had no valid route JSON. Try again.' }
  }
  const source = isRecord(json.route) ? json.route : json
  const when = replyText(source.when, MAX_LONG_TEXT)
  const instructions = replyText(source.instructions, MAX_LONG_TEXT)
  if (!when && !instructions) {
    return { ok: false, error: 'The AI reply had no routing condition or role description.' }
  }
  return {
    ok: true,
    reply: replyText(json.reply, MAX_LONG_TEXT),
    summary: replyText(json.summary, 400),
    when,
    instructions
  }
}
