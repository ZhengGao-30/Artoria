// Renderer side of the tool-free AI team architect: request, cancel, and apply-with-undo.
import { toast } from 'sonner'
import { useAppStore } from '@/store'
import type { AgentModeModelOption } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { isTuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent-config'
import { isTuiAgentEnabled } from '../../../../shared/agent-launch/catalog/tui-agent-selection'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { mergeProposedModeIntoSettings } from '../../../../shared/agent-modes/agent-mode-architect-patch'
import {
  isAgentModeArchitectAdvisorAgent,
  type AgentModeArchitectAdvisorAgent,
  type AgentModeArchitectModelCatalog,
  type AgentModeArchitectRequest,
  type AgentModeArchitectResult
} from '../../../../shared/agent-modes/agent-mode-architect-types'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../shared/agent-modes/agent-mode-presets'
import { normalizeAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { AgentModeProfile } from '../../../../shared/agent-modes/agent-mode-types'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'

export function newAgentModeAiAssistRequestId(): string {
  return createNonSecureContextUuid()
}

/** Never rejects: IPC failures and missing desktop APIs come back as `{ ok: false }`. */
export async function requestAgentModeAiAssist(
  request: AgentModeArchitectRequest
): Promise<AgentModeArchitectResult> {
  const api = window.api.agentModes
  if (!api) {
    return { ok: false, error: 'AI team drafting is only available in the Artoria desktop app.' }
  }
  try {
    const result = await api.aiAssist(request)
    return result && typeof result === 'object' && typeof result.ok === 'boolean'
      ? result
      : { ok: false, error: 'The AI assistant returned an unreadable answer.' }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export function cancelAgentModeAiAssist(requestId: string): void {
  void window.api.agentModes?.cancelAiAssist(requestId).catch(() => undefined)
}

/** Selectable agents the user has not turned off; what an AI draft may assign. */
export function architectAvailableAgents(
  disabledAgents: Iterable<unknown> | null | undefined
): string[] {
  return AGENT_MODE_SELECTABLE_AGENTS.map((agent) => agent.id).filter(
    (agent) => !isTuiAgent(agent) || isTuiAgentEnabled(agent, disabledAgents)
  )
}

/** The mode's own Front-Desk when it can advise from the sandbox, else Antigravity. */
export function defaultArchitectAdvisorAgent(
  mode: Pick<AgentModeProfile, 'frontDesk'> | null | undefined
): AgentModeArchitectAdvisorAgent {
  const agent = mode?.frontDesk.agent
  return isAgentModeArchitectAdvisorAgent(agent) ? agent : 'antigravity'
}

/** Model ids the architect may pick, trimmed to what a prompt can carry. */
export function architectModelCatalog(
  modelsByAgent: Record<string, readonly AgentModeModelOption[]>
): AgentModeArchitectModelCatalog {
  const catalog: AgentModeArchitectModelCatalog = {}
  for (const [agent, models] of Object.entries(modelsByAgent)) {
    if (models.length > 0) {
      catalog[agent] = models.slice(0, 40).map((model) => ({ id: model.id, label: model.label }))
    }
  }
  return catalog
}

export type ApplyAgentModeOptions = {
  mode: AgentModeProfile
  /** Make it the active mode (a new team usually is). */
  activate?: boolean
  /** Also bind this project to the mode. */
  bindProjectId?: string | null
  successMessage: string
  undoLabel: string
}

/**
 * Persists `mode` and shows a toast whose undo restores the exact pre-apply agent modes (and binding).
 * Returns the stored mode, or `mode-limit` when no more modes fit.
 */
export function applyAgentModeWithUndo(
  options: ApplyAgentModeOptions
): { ok: true; mode: AgentModeProfile } | { ok: false; error: 'mode-limit' } {
  const { settings, updateSettings } = useAppStore.getState()
  const previousModes = structuredClone(normalizeAgentModesSettings(settings?.agentModes))
  const previousBindings = structuredClone(settings?.agentModeProjectBindings ?? {})
  const merged = mergeProposedModeIntoSettings(previousModes, options.mode, {
    activate: options.activate
  })
  if (!merged.ok) {
    return merged
  }
  const updates: Partial<GlobalSettings> = { agentModes: merged.settings }
  if (options.bindProjectId) {
    updates.agentModeProjectBindings = {
      ...previousBindings,
      [options.bindProjectId]: merged.mode.id
    }
  }
  void updateSettings(updates)
  toast.success(options.successMessage, {
    action: {
      label: options.undoLabel,
      onClick: () => {
        void useAppStore.getState().updateSettings({
          agentModes: previousModes,
          ...(options.bindProjectId ? { agentModeProjectBindings: previousBindings } : {})
        })
      }
    }
  })
  return { ok: true, mode: merged.mode }
}
