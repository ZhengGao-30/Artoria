import { normalizeAgentModesSettings } from './agent-mode-settings-normalizer'
import type { AgentModeProfile, AgentModesSettings } from './agent-mode-types'

export type MergeProposedModeResult =
  | { ok: true; settings: AgentModesSettings; mode: AgentModeProfile }
  | { ok: false; error: 'mode-limit' }

/** Replaces (or appends) `mode` through the sanitizer and normalizer; the stored shape is what comes back. */
export function mergeProposedModeIntoSettings(
  current: unknown,
  mode: AgentModeProfile,
  options: { activate?: boolean } = {}
): MergeProposedModeResult {
  const normalized = normalizeAgentModesSettings(current)
  const exists = normalized.modes.some((item) => item.id === mode.id)
  const modes = exists
    ? normalized.modes.map((item) => (item.id === mode.id ? mode : item))
    : [...normalized.modes, mode]
  const settings = normalizeAgentModesSettings({
    activeModeId: options.activate ? mode.id : normalized.activeModeId,
    modes
  })
  const stored = settings.modes.find((item) => item.id === mode.id)
  return stored ? { ok: true, settings, mode: stored } : { ok: false, error: 'mode-limit' }
}
