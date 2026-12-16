// The one structural check for persisted agent-mode settings; main runs it on load and on every write.
// It never imports the presets, so main's bundles stay free of their prompt text.
import { isBuiltInAgentModeId } from './agent-mode-ids'
import {
  AGENT_MODE_EFFORT_LEVELS,
  AGENT_MODE_PERMISSION_SCOPES,
  type AgentModeEffortLevel,
  type AgentModeEndpoint,
  type AgentModeGuardrails,
  type AgentModeKind,
  type AgentModePermissionScope,
  type AgentModeProfile,
  type AgentModeProjectBindings,
  type AgentModeQuickAction,
  type AgentModeRouteRule,
  type AgentModesGlobalSettings,
  type AgentModesSettings
} from './agent-mode-types'

/** Built-ins included; the normalizer keeps the same cap after restoring missing built-ins. */
export const MAX_AGENT_MODES = 24
export const MAX_ROUTES_PER_MODE = 24
export const MAX_QUICK_ACTIONS = 16
const MAX_PROJECT_BINDINGS = 512
export const MAX_ID = 80
export const MAX_SHORT_TEXT = 160
export const MAX_LONG_TEXT = 2000

const DEFAULT_GUARDRAILS: AgentModeGuardrails = {
  singleFrontDeskOnly: true,
  blockIdeatorCoreCodeEdits: false,
  failFastResearchCode: false,
  requireSpecApprovalBeforeCode: true,
  independentAuditBeforeRun: false,
  interactiveMotionPreviewLoop: false
}

const GUARDRAIL_KEYS: readonly (keyof AgentModeGuardrails)[] = [
  'singleFrontDeskOnly',
  'blockIdeatorCoreCodeEdits',
  'failFastResearchCode',
  'requireSpecApprovalBeforeCode',
  'independentAuditBeforeRun',
  'interactiveMotionPreviewLoop'
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanString(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') {
    return fallback
  }
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLength) : fallback
}

export function parseAgentModeEffortLevel(
  value: unknown,
  fallback: AgentModeEffortLevel
): AgentModeEffortLevel {
  return AGENT_MODE_EFFORT_LEVELS.find((item) => item === value) ?? fallback
}

export function parseAgentModePermissionScope(
  value: unknown,
  fallback: AgentModePermissionScope
): AgentModePermissionScope {
  return AGENT_MODE_PERMISSION_SCOPES.find((item) => item === value) ?? fallback
}

function sanitizeEndpoint(
  value: unknown,
  fallback: AgentModeEndpoint,
  options?: { upgradeLegacyBuiltIn?: boolean }
): AgentModeEndpoint {
  if (!isRecord(value)) {
    return { ...fallback }
  }
  const hasExplicitUltracode = typeof value.ultracode === 'boolean'
  const ultracode = hasExplicitUltracode
    ? (value.ultracode as boolean)
    : (fallback.ultracode ?? true)
  let effort = parseAgentModeEffortLevel(value.effort, fallback.effort)
  if (
    options?.upgradeLegacyBuiltIn &&
    !hasExplicitUltracode &&
    (effort === 'high' || effort === 'medium')
  ) {
    effort = 'xhigh'
  }
  return {
    agent: cleanString(value.agent, fallback.agent, 64),
    model: cleanString(value.model, '', MAX_SHORT_TEXT),
    effort,
    ultracode
  }
}

export function sanitizeAgentModeRouteRule(
  value: unknown,
  index: number,
  options?: { upgradeLegacyBuiltIn?: boolean }
): AgentModeRouteRule | null {
  if (!isRecord(value)) {
    return null
  }
  const endpoint = sanitizeEndpoint(
    value.endpoint,
    {
      agent: 'antigravity',
      model: '',
      effort: 'xhigh',
      ultracode: true
    },
    options
  )
  return {
    id: cleanString(value.id, `route-${index + 1}`, MAX_ID),
    label: cleanString(value.label, `Route ${index + 1}`, MAX_SHORT_TEXT),
    when: cleanString(value.when, '', MAX_LONG_TEXT),
    endpoint,
    fallback: isRecord(value.fallback) ? sanitizeEndpoint(value.fallback, endpoint, options) : null,
    permissionScope: parseAgentModePermissionScope(value.permissionScope, 'workspace-write'),
    instructions: cleanString(value.instructions, '', MAX_LONG_TEXT),
    enabled: typeof value.enabled === 'boolean' ? value.enabled : true
  }
}

function sanitizeGuardrails(value: unknown): AgentModeGuardrails {
  const raw = isRecord(value) ? value : {}
  const result = { ...DEFAULT_GUARDRAILS }
  for (const key of GUARDRAIL_KEYS) {
    const flag = raw[key]
    if (typeof flag === 'boolean') {
      result[key] = flag
    }
  }
  return result
}

function sanitizeQuickAction(value: unknown, index: number): AgentModeQuickAction | null {
  if (!isRecord(value)) {
    return null
  }
  const prompt = cleanString(value.prompt, '', MAX_LONG_TEXT)
  if (!prompt) {
    return null
  }
  const routeId = cleanString(value.routeId, '', MAX_ID)
  return {
    id: cleanString(value.id, `action-${index + 1}`, MAX_ID),
    label: cleanString(value.label, `Quick action ${index + 1}`, MAX_SHORT_TEXT),
    ...(routeId ? { routeId } : {}),
    prompt
  }
}

function sanitizeList<T>(value: unknown, max: number, item: (v: unknown, i: number) => T | null) {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .slice(0, max)
    .map(item)
    .filter((entry): entry is T => entry !== null)
}

export function sanitizeAgentModeProfile(value: unknown, index = 0): AgentModeProfile | null {
  if (!isRecord(value)) {
    return null
  }
  const id = cleanString(value.id, `custom-${index + 1}`, MAX_ID)
  // Built-in identity comes from the id alone; a payload cannot mark itself built-in or re-kind one.
  const builtIn = isBuiltInAgentModeId(id)
  const kind: AgentModeKind = isBuiltInAgentModeId(id)
    ? id
    : value.kind === 'research' || value.kind === 'engineering'
      ? value.kind
      : 'custom'
  const rawCheckIn = value.supervisorCheckInMinutes
  const supervisorCheckInMinutes =
    typeof rawCheckIn === 'number' && Number.isFinite(rawCheckIn)
      ? Math.max(0, Math.min(120, Math.round(rawCheckIn)))
      : 5
  const upgradeOptions = builtIn ? { upgradeLegacyBuiltIn: true } : undefined
  return {
    id,
    name: cleanString(value.name, `Mode ${index + 1}`, MAX_SHORT_TEXT),
    description: cleanString(value.description, '', MAX_LONG_TEXT),
    kind,
    builtIn,
    frontDesk: sanitizeEndpoint(
      value.frontDesk,
      { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
      upgradeOptions
    ),
    routes: sanitizeList(value.routes, MAX_ROUTES_PER_MODE, (entry, routeIndex) =>
      sanitizeAgentModeRouteRule(entry, routeIndex, upgradeOptions)
    ),
    guardrails: sanitizeGuardrails(value.guardrails),
    quickActions: sanitizeList(value.quickActions, MAX_QUICK_ACTIONS, sanitizeQuickAction),
    supervisorCheckInMinutes
  }
}

export function sanitizeAgentModesSettings(input: unknown): AgentModesSettings | undefined {
  if (!isRecord(input) || !Array.isArray(input.modes)) {
    return undefined
  }
  const seenIds = new Set<string>()
  const modes: AgentModeProfile[] = []
  for (let i = 0; i < input.modes.length && modes.length < MAX_AGENT_MODES; i++) {
    const mode = sanitizeAgentModeProfile(input.modes[i], i)
    if (!mode || seenIds.has(mode.id)) {
      continue
    }
    seenIds.add(mode.id)
    modes.push(mode)
  }
  if (modes.length === 0) {
    return undefined
  }
  const requestedActive = cleanString(input.activeModeId, '', MAX_ID)
  return { activeModeId: seenIds.has(requestedActive) ? requestedActive : modes[0].id, modes }
}

/** Unknown mode ids are kept: a mode deleted later simply leaves its projects unbound at read time. */
export function sanitizeAgentModeProjectBindings(input: unknown): AgentModeProjectBindings {
  const bindings: AgentModeProjectBindings = {}
  if (!isRecord(input)) {
    return bindings
  }
  const valid: [string, string][] = []
  for (const [projectId, modeId] of Object.entries(input)) {
    const cleanModeId = cleanString(modeId, '', MAX_ID)
    if (projectId && projectId.length <= 512 && cleanModeId) {
      valid.push([projectId, cleanModeId])
    }
  }
  // New bindings are appended, so at capacity the oldest (likely removed projects) give way.
  for (const [projectId, modeId] of valid.slice(-MAX_PROJECT_BINDINGS)) {
    bindings[projectId] = modeId
  }
  return bindings
}

/** Only the agent-mode keys present in `updates`, sanitized. */
export function sanitizeAgentModeSettingsUpdate(
  updates: Partial<Record<keyof AgentModesGlobalSettings, unknown>>
): AgentModesGlobalSettings {
  return {
    ...('agentModes' in updates
      ? { agentModes: sanitizeAgentModesSettings(updates.agentModes) }
      : {}),
    ...('agentModeProjectBindings' in updates
      ? {
          agentModeProjectBindings: sanitizeAgentModeProjectBindings(
            updates.agentModeProjectBindings
          )
        }
      : {})
  }
}
