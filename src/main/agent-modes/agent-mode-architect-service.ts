// The AI team architect: a tool-free text task in an empty temp folder that only drafts AgentModeProfile data.
// It never writes settings; the renderer persists a draft only after the user confirms its diff.
import { randomUUID } from 'node:crypto'
import { isTuiAgentEnabled } from '../../shared/agent-launch/catalog/tui-agent-selection'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import { computeAgentModeDiff } from '../../shared/agent-modes/agent-mode-architect-diff'
import {
  applyModeArchitectPatch,
  mergeProposedModeIntoSettings
} from '../../shared/agent-modes/agent-mode-architect-patch'
import {
  buildModeEditPrompt,
  buildRouteCompletionPrompt,
  buildTeamArchitectPrompt
} from '../../shared/agent-modes/agent-mode-architect-prompts'
import {
  parseAgentModeArchitectRequest,
  parseArchitectModeOutput,
  parseRouteCompletionOutput
} from '../../shared/agent-modes/agent-mode-architect-schema'
import {
  AGENT_MODE_ARCHITECT_TIMEOUT_MS,
  type AgentModeArchitectAdvisor,
  type AgentModeArchitectRequest,
  type AgentModeArchitectResult
} from '../../shared/agent-modes/agent-mode-architect-types'
import type { AgentModesSettings } from '../../shared/agent-modes/agent-mode-types'
import { getCommitMessageAgentSpec } from '../../shared/source-control/ai/generation/commit-message-agent-spec'
import type { ResolvedSourceControlAiGenerationParams } from '../../shared/source-control/ai/source-control-ai-operation-resolution'
import {
  prepareLocalCommitMessageAgentEnv,
  type CommitMessageAgentEnvironmentResolvers
} from '../text-generation/execution/commit-message-agent-environment'
import { cancelLocalGeneration } from '../text-generation/execution/source-control-generation-lanes'
import {
  generateAgentModeArchitectDraft,
  type GenerateAgentModeArchitectResult
} from '../text-generation/requests/agent-mode-architect-generation-request'
import type { CommitMessageGenerationTarget } from '../text-generation/source-control-text-generation-types'
import {
  agentModeArchitectCommandOverride,
  prepareAgentModeArchitectFolder
} from './agent-mode-architect-sandbox'

export type AgentModeArchitectSettings = {
  agentModes?: AgentModesSettings
  disabledTuiAgents?: readonly unknown[]
  agentCmdOverrides?: Partial<Record<TuiAgent, string>>
}

export type AgentModeArchitectDeps = {
  getSettings: () => AgentModeArchitectSettings
  getAgentEnvResolvers: () => CommitMessageAgentEnvironmentResolvers | undefined
  /** Test seam; defaults to the real tool-free generation request. */
  generate?: (input: {
    prompt: string
    params: ResolvedSourceControlAiGenerationParams
    target: CommitMessageGenerationTarget
  }) => Promise<GenerateAgentModeArchitectResult>
}

const SAFE_MODEL_ID = /^[\w.:/@+-]+$/
const stopsByRequest = new Map<string, () => void>()

export function cancelAgentModeArchitect(requestId: string): void {
  stopsByRequest.get(requestId)?.()
}

/** Only Antigravity and Claude enforce a verified tool-free CLI sandbox; anything else falls back. */
export function resolveArchitectAdvisor(
  requested: AgentModeArchitectAdvisor | undefined,
  disabledAgents: readonly unknown[] | undefined
): AgentModeArchitectAdvisor | null {
  const enabled = (agent: 'antigravity' | 'claude'): boolean =>
    isTuiAgentEnabled(agent, disabledAgents)
  if (requested && (requested.agent === 'antigravity' || requested.agent === 'claude')) {
    if (enabled(requested.agent)) {
      const model = requested.model?.trim()
      return model && model.length <= 160 && SAFE_MODEL_ID.test(model)
        ? { agent: requested.agent, model }
        : { agent: requested.agent }
    }
  }
  if (enabled('antigravity')) {
    return { agent: 'antigravity' }
  }
  return enabled('claude') ? { agent: 'claude' } : null
}

function generationParams(
  advisor: AgentModeArchitectAdvisor,
  settings: AgentModeArchitectSettings
): ResolvedSourceControlAiGenerationParams {
  const override = agentModeArchitectCommandOverride(
    advisor.agent,
    settings.agentCmdOverrides?.[advisor.agent]
  )
  return {
    agentId: advisor.agent,
    model: advisor.model ?? getCommitMessageAgentSpec(advisor.agent)?.defaultModelId ?? 'default',
    ...(override ? { agentCommandOverride: override } : {})
  }
}

function promptFor(request: AgentModeArchitectRequest): string {
  switch (request.kind) {
    case 'build-team':
      return buildTeamArchitectPrompt(request)
    case 'edit-mode':
      return buildModeEditPrompt(request)
    case 'complete-route':
      return buildRouteCompletionPrompt(request)
  }
}

function withNotes(text: string, notes: readonly string[]): string {
  return notes.length > 0 ? `${text}${text ? '\n' : ''}(${notes.slice(0, 4).join(' ')})` : text
}

/** Turns the model's raw answer into a validated proposal; pure apart from reading saved modes. */
export function finalizeArchitectOutput(
  request: AgentModeArchitectRequest,
  rawOutput: string,
  savedModes: unknown,
  meta: { advisorUsed: string; elapsedMs: number }
): AgentModeArchitectResult {
  if (request.kind === 'complete-route') {
    const parsed = parseRouteCompletionOutput(rawOutput)
    if (!parsed.ok) {
      return { ok: false, error: parsed.error }
    }
    return {
      ok: true,
      reply: parsed.reply,
      summary: parsed.summary,
      completedRoute: {
        when: parsed.when || request.route.when,
        instructions: parsed.instructions || request.route.instructions
      },
      ...meta
    }
  }
  const parsed = parseArchitectModeOutput(rawOutput)
  if (!parsed.ok) {
    return { ok: false, error: parsed.error }
  }
  const base = request.kind === 'edit-mode' ? request.mode : (request.currentDraft ?? null)
  const patched = applyModeArchitectPatch({
    base,
    candidate: parsed.candidate,
    target: request.kind === 'edit-mode' ? 'edit' : 'new-custom',
    availableAgents: request.availableAgents,
    locale: request.locale
  })
  const merged = mergeProposedModeIntoSettings(savedModes, patched.mode)
  if (!merged.ok) {
    return {
      ok: false,
      error: 'No more teams fit (24 at most). Delete a custom team first, then try again.'
    }
  }
  return {
    ok: true,
    reply: withNotes(parsed.reply, patched.notes),
    summary: parsed.summary,
    proposedMode: merged.mode,
    diff: computeAgentModeDiff(base, merged.mode),
    ...meta
  }
}

export async function runAgentModeArchitect(
  rawRequest: unknown,
  deps: AgentModeArchitectDeps
): Promise<AgentModeArchitectResult> {
  const parsed = parseAgentModeArchitectRequest(rawRequest)
  if (!parsed.ok) {
    return { ok: false, error: parsed.error }
  }
  const request = parsed.request
  const startedAt = Date.now()
  const stop = Promise.withResolvers<'timed-out' | 'canceled'>()
  const timer = setTimeout(() => stop.resolve('timed-out'), AGENT_MODE_ARCHITECT_TIMEOUT_MS)
  const cancel = (): void => stop.resolve('canceled')
  stopsByRequest.get(request.requestId)?.()
  stopsByRequest.set(request.requestId, cancel)
  let cwd: string | null = null
  // Runs share the folder, so each gets its own cancel lane; a cancel or timeout stops only its own agent.
  const laneId = randomUUID()
  let stopped = false
  try {
    const settings = deps.getSettings()
    const advisor = resolveArchitectAdvisor(request.advisor, settings.disabledTuiAgents)
    if (!advisor) {
      return {
        ok: false,
        error: 'Turn on Antigravity or Claude in Settings to use the AI assistant.'
      }
    }
    const prepared = await Promise.race([
      prepareLocalCommitMessageAgentEnv(advisor.agent, deps.getAgentEnvResolvers()),
      stop.promise
    ])
    if (typeof prepared === 'string') {
      return stoppedResult(prepared)
    }
    if (!prepared.ok) {
      return { ok: false, error: prepared.error }
    }
    cwd = await prepareAgentModeArchitectFolder()
    const generate = deps.generate ?? generateAgentModeArchitectDraft
    const outcome = await Promise.race([
      generate({
        prompt: promptFor(request),
        params: generationParams(advisor, settings),
        target: { kind: 'local', cwd, laneId, ...(prepared.env ? { env: prepared.env } : {}) }
      }),
      stop.promise
    ])
    if (typeof outcome === 'string') {
      stopped = true
      return stoppedResult(outcome)
    }
    if (!outcome.success) {
      return outcome.canceled
        ? { ok: false, error: 'Canceled.', canceled: true }
        : { ok: false, error: outcome.error }
    }
    return finalizeArchitectOutput(request, outcome.rawOutput, deps.getSettings().agentModes, {
      advisorUsed: advisor.agent,
      elapsedMs: Date.now() - startedAt
    })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  } finally {
    clearTimeout(timer)
    if (stopsByRequest.get(request.requestId) === cancel) {
      stopsByRequest.delete(request.requestId)
    }
    if (stopped && cwd) {
      cancelLocalGeneration('agent-mode-architect', cwd, laneId)
    }
  }
}

function stoppedResult(reason: 'timed-out' | 'canceled'): AgentModeArchitectResult {
  return reason === 'canceled'
    ? { ok: false, error: 'Canceled.', canceled: true }
    : {
        ok: false,
        error: `The AI assistant took longer than ${AGENT_MODE_ARCHITECT_TIMEOUT_MS / 1000}s. Try again.`
      }
}
