// Effective agent modes: the persisted modes (sanitized) with any missing built-in restored from its preset.
import { BUILT_IN_AGENT_MODES, cloneAgentModeProfile } from './agent-mode-presets'
import { MAX_AGENT_MODES, sanitizeAgentModesSettings } from './agent-mode-settings-sanitizer'
import type {
  AgentModeProfile,
  AgentModesGlobalSettings,
  AgentModesSettings
} from './agent-mode-types'

export {
  parseAgentModeEffortLevel,
  parseAgentModePermissionScope
} from './agent-mode-settings-sanitizer'

/** Built-ins first in preset order, then custom modes in saved order; never shares objects with the presets. */
export function normalizeAgentModesSettings(input: unknown): AgentModesSettings {
  const sanitized = sanitizeAgentModesSettings(input)
  const savedById = new Map(sanitized?.modes.map((mode) => [mode.id, mode]))
  const builtIns: AgentModeProfile[] = BUILT_IN_AGENT_MODES.map(
    (preset) => savedById.get(preset.id) ?? cloneAgentModeProfile(preset)
  )
  const custom = (sanitized?.modes ?? []).filter((mode) => !mode.builtIn)
  const modes = [...builtIns, ...custom].slice(0, MAX_AGENT_MODES)
  const activeModeId = modes.some((mode) => mode.id === sanitized?.activeModeId)
    ? sanitized!.activeModeId
    : modes[0].id
  return { activeModeId, modes }
}

/** The mode a project is bound to, resolved over the user's current settings; null when unbound or deleted. */
export function resolveProjectAgentMode(
  settings: AgentModesGlobalSettings | null | undefined,
  projectId: string | null | undefined
): AgentModeProfile | null {
  const modeId = projectId ? settings?.agentModeProjectBindings?.[projectId] : undefined
  if (!modeId) {
    return null
  }
  return (
    normalizeAgentModesSettings(settings?.agentModes).modes.find((m) => m.id === modeId) ?? null
  )
}

export type AgentModesImportResult =
  | { ok: true; settings: AgentModesSettings }
  | { ok: false; error: 'invalid-json' | 'missing-modes' }

export function parseAgentModesImportJson(raw: string): AgentModesImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'invalid-json' }
  }
  if (!sanitizeAgentModesSettings(parsed)) {
    return { ok: false, error: 'missing-modes' }
  }
  return { ok: true, settings: normalizeAgentModesSettings(parsed) }
}
