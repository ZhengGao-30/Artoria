import { createHash } from 'node:crypto'
import { compileAgentModePrompt } from '../../../../shared/agent-modes/agent-mode-routing-compiler'
import {
  normalizeAgentModesSettings,
  resolveProjectAgentMode
} from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type {
  AgentModeEndpoint,
  AgentModeProfile,
  AgentModesGlobalSettings
} from '../../../../shared/agent-modes/agent-mode-types'
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { normalizeRuntimePathForComparison } from '../../../../shared/file-access/cross-platform-path'
import type { Repo } from '../../../../shared/repository/repo-types'
import { getRepoIdFromWorktreeId } from '../../../../shared/worktree/id'

export type WorkspaceAgentModeInstructionsInput = {
  record: Pick<AgentSessionRecord, 'location' | 'provider'>
  launchDirectory: string
  settings: AgentModesGlobalSettings | null | undefined
  repos: readonly Pick<Repo, 'id' | 'path'>[]
  isBotHome: boolean
  isWorkerChat: boolean
  hostPlatform?: NodeJS.Platform
  /** Agents that can launch here; a route whose primary is missing compiles to its fallback. */
  installedAgents?: readonly string[]
}

export type WorkspaceAgentModeProtocol = {
  mode: AgentModeProfile
  prompt: string
  instructionsKey: string
}

/** Resolves the bound mode, or else the active mode (built-in or custom bay), for a workspace. */
export function resolveWorkspaceAgentModeForWorktree(
  workspaceId: string,
  launchDirectory: string,
  settings: AgentModesGlobalSettings | null | undefined,
  repos: readonly Pick<Repo, 'id' | 'path'>[]
): AgentModeProfile | null {
  const fromWorktreeId = getRepoIdFromWorktreeId(workspaceId)
  const direct = resolveProjectAgentMode(settings, fromWorktreeId)
  if (direct) {
    return direct
  }
  const trimmedDir = launchDirectory.trim()
  if (trimmedDir) {
    const normalizedLaunch = normalizeRuntimePathForComparison(trimmedDir)
    const matchedRepo = repos.find(
      (repo) =>
        repo.path.trim() && normalizeRuntimePathForComparison(repo.path) === normalizedLaunch
    )
    const byDir = matchedRepo ? resolveProjectAgentMode(settings, matchedRepo.id) : null
    if (byDir) {
      return byDir
    }
  }
  // Every chat launched under the active bay (Research, Engineering or a custom team) enforces its
  // division of labor even before its project is explicitly written to agentModeProjectBindings.
  const normalized = normalizeAgentModesSettings(settings?.agentModes)
  return normalized.modes.find((mode) => mode.id === normalized.activeModeId) ?? null
}

/**
 * Resolves the configured endpoint for a background worker agent within a mode, defaulting to xhigh + ultracode.
 * Several routes on one agent with different models leave the model empty: the worker's explicit `--model`
 * (or its own default) wins instead of whichever route happens to come first.
 */
export function resolveModeEndpointForWorkerAgent(
  mode: AgentModeProfile,
  agent: string,
  requestedModel?: string
): AgentModeEndpoint {
  const enabledRoutes = mode.routes.filter((route) => route.enabled)
  const trimmedRequestedModel = requestedModel?.trim() ?? ''
  if (trimmedRequestedModel) {
    const exactRoute = enabledRoutes.find(
      (route) =>
        route.endpoint.agent === agent && route.endpoint.model.trim() === trimmedRequestedModel
    )
    if (exactRoute) {
      return exactRoute.endpoint
    }
    const exactFallback = enabledRoutes.find(
      (route) =>
        route.fallback?.agent === agent && route.fallback.model.trim() === trimmedRequestedModel
    )
    if (exactFallback?.fallback) {
      return exactFallback.fallback
    }
  }
  const matching = enabledRoutes.filter((route) => route.endpoint.agent === agent)
  if (matching.length === 1) {
    return matching[0].endpoint
  }
  if (matching.length > 1) {
    const models = new Set(matching.map((route) => route.endpoint.model.trim()))
    if (models.size === 1) {
      return matching[0].endpoint
    }
    return {
      agent,
      model: '',
      effort: matching[0].endpoint.effort,
      ultracode: matching.some((route) => route.endpoint.ultracode !== false)
    }
  }
  const fallback = enabledRoutes.find((route) => route.fallback?.agent === agent)
  if (fallback?.fallback) {
    return fallback.fallback
  }
  if (mode.frontDesk.agent === agent) {
    return mode.frontDesk
  }
  return { agent, model: '', effort: 'xhigh', ultracode: true }
}

/**
 * Resolves the active Research/Engineering/Custom mode protocol and its deterministic hash key
 * for any human-facing structured chat inside a mode-bound workspace or active bay.
 */
export function resolveWorkspaceAgentModeProtocol(
  input: WorkspaceAgentModeInstructionsInput
): WorkspaceAgentModeProtocol | null {
  if (input.isBotHome || input.isWorkerChat) {
    return null
  }
  const mode = resolveWorkspaceAgentModeForWorktree(
    input.record.location.workspaceId,
    input.launchDirectory,
    input.settings,
    input.repos
  )
  if (!mode) {
    return null
  }
  const prompt = compileAgentModePrompt(mode, {
    systemPrompt: true,
    hostPlatform: input.hostPlatform ?? process.platform,
    ...(input.installedAgents ? { installedAgents: input.installedAgents } : {})
  })
  const instructionsKey = `agent-mode:${createHash('sha256').update(prompt).digest('hex').slice(0, 16)}`
  return { mode, prompt, instructionsKey }
}

/**
 * Compiles the active Research/Engineering/Custom mode routing protocol into system-prompt
 * instructions for any human-facing structured chat inside a mode-bound workspace.
 */
export function resolveWorkspaceAgentModeInstructions(
  input: WorkspaceAgentModeInstructionsInput
): string | null {
  return resolveWorkspaceAgentModeProtocol(input)?.prompt ?? null
}
