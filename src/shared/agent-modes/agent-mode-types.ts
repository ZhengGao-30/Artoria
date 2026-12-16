export const AGENT_MODE_EFFORT_LEVELS = [
  'default',
  'none',
  'low',
  'medium',
  'high',
  'xhigh'
] as const

export type AgentModeEffortLevel = (typeof AGENT_MODE_EFFORT_LEVELS)[number]

export const AGENT_MODE_PERMISSION_SCOPES = [
  'read-only',
  'plot-and-preview',
  'workspace-write',
  'full'
] as const

export type AgentModePermissionScope = (typeof AGENT_MODE_PERMISSION_SCOPES)[number]

export type AgentModeEndpoint = {
  agent: string
  model: string
  effort: AgentModeEffortLevel
  ultracode?: boolean
}

export type AgentModeRouteRule = {
  id: string
  label: string
  when: string
  endpoint: AgentModeEndpoint
  fallback: AgentModeEndpoint | null
  permissionScope: AgentModePermissionScope
  instructions: string
  enabled: boolean
}

export type AgentModeGuardrails = {
  singleFrontDeskOnly: boolean
  blockIdeatorCoreCodeEdits: boolean
  failFastResearchCode: boolean
  requireSpecApprovalBeforeCode: boolean
  independentAuditBeforeRun: boolean
  interactiveMotionPreviewLoop: boolean
}

export type AgentModeQuickAction = {
  id: string
  label: string
  routeId?: string
  prompt: string
}

export type AgentModeKind = 'research' | 'engineering' | 'custom'

export type AgentModeProfile = {
  id: string
  name: string
  description: string
  kind: AgentModeKind
  builtIn: boolean
  frontDesk: AgentModeEndpoint
  routes: AgentModeRouteRule[]
  guardrails: AgentModeGuardrails
  quickActions: AgentModeQuickAction[]
  /** Periodic interval (in minutes) to wake idle coordinators for active-worker inspection; 0 disables. */
  supervisorCheckInMinutes?: number
}

export type AgentModesSettings = {
  activeModeId: string
  modes: AgentModeProfile[]
}

/** Project (repo id) to agent mode id; a project absent here runs without a mode. */
export type AgentModeProjectBindings = Record<string, string>

export type AgentModesGlobalSettings = {
  /** Absent means the built-in presets; readers resolve through normalizeAgentModesSettings. */
  agentModes?: AgentModesSettings
  agentModeProjectBindings?: AgentModeProjectBindings
}
