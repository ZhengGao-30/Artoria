// Kept apart from the presets so main's settings sanitizer can know built-in ids without their prompt text.
export const RESEARCH_MODE_ID = 'research'
export const ENGINEERING_MODE_ID = 'engineering'

export const BUILT_IN_AGENT_MODE_IDS = [RESEARCH_MODE_ID, ENGINEERING_MODE_ID] as const

export type BuiltInAgentModeId = (typeof BUILT_IN_AGENT_MODE_IDS)[number]

export function isBuiltInAgentModeId(id: string): id is BuiltInAgentModeId {
  return id === RESEARCH_MODE_ID || id === ENGINEERING_MODE_ID
}
