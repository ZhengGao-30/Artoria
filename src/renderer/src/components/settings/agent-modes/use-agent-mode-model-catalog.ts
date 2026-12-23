import { useEffect, useState } from 'react'
import { callStructuredAgentSession } from '@/runtime/native-chat/requests/structured-agent-session-call'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { AgentSessionModelCatalogResult } from '../../../../../shared/agent-session/agent-session-wire'
import { getAgentSessionOptionCatalog } from '../../../../../shared/agent-session/options/agent-session-option-catalog'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../shared/execution-host/execution-host'

export type AgentModeModelOption = {
  id: string
  label: string
  efforts?: readonly string[]
  supportsUltracode?: boolean
}

type LiveCatalogEntry = { models: readonly AgentModeModelOption[]; fetchedAt: number }

/** Server-side rollouts add models without a restart, so live listings are re-read after this. */
export const AGENT_MODE_LIVE_CATALOG_TTL_MS = 5 * 60_000

const LIVE_CATALOG_CACHE = new Map<string, LiveCatalogEntry>()
const IN_FLIGHT_FETCHES = new Map<string, Promise<readonly AgentModeModelOption[] | null>>()

// Flagships offered before (or beyond) what the host lists, so new models are pickable at once.
const CURATED_FLAGSHIP_MODELS: Readonly<Partial<Record<string, readonly AgentModeModelOption[]>>> =
  {
    claude: [
      { id: 'claude-opus-5-6', label: 'Opus 5.6 (claude-opus-5-6)' },
      { id: 'claude-fable-5-2', label: 'Fable 5.2 (claude-fable-5-2)' },
      { id: 'claude-sonnet-5-6', label: 'Sonnet 5.6 (claude-sonnet-5-6)' },
      { id: 'claude-haiku-5-5', label: 'Haiku 5.5 (claude-haiku-5-5)' },
      { id: 'claude-opus-5-5', label: 'Opus 5.5 (claude-opus-5-5)' },
      { id: 'opus', label: 'Opus (Latest alias)' },
      { id: 'fable', label: 'Fable (Latest alias)' },
      { id: 'sonnet', label: 'Sonnet (Latest alias)' },
      { id: 'haiku', label: 'Haiku (Latest alias)' }
    ],
    antigravity: [
      { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
      { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
      { id: 'gemini-helium', label: 'Gemini Helium' },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
      { id: 'gemini-pro-orchestrator-neon', label: 'Orchestrator (Neon)' },
      { id: 'gemini-pro-orchestrator', label: 'Orchestrator (Carbon)' },
      { id: 'claude-opus-5-6', label: 'Claude Opus 5.6' },
      { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6' },
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' }
    ]
  }

function cacheKey(agent: string, worktreeId: string | null | undefined): string {
  return `${worktreeId ?? 'global'}:${agent}`
}

function freshLiveCatalog(key: string): readonly AgentModeModelOption[] | null {
  const entry = LIVE_CATALOG_CACHE.get(key)
  if (!entry) {
    return null
  }
  const age = Date.now() - entry.fetchedAt
  return age >= 0 && age < AGENT_MODE_LIVE_CATALOG_TTL_MS ? entry.models : null
}

function rememberLiveCatalog(key: string, models: readonly AgentModeModelOption[]): void {
  LIVE_CATALOG_CACHE.set(key, { models, fetchedAt: Date.now() })
}

/** Drops cached live listings so the next picker read asks the host again. */
export function clearAgentModeModelCatalogCache(): void {
  LIVE_CATALOG_CACHE.clear()
}

function staticCatalogModels(agent: string): readonly AgentModeModelOption[] {
  const catalog = getAgentSessionOptionCatalog(agent)
  if (!catalog?.models?.length) {
    return []
  }
  return catalog.models.map((model) => {
    const effortOption = model.options?.find((opt) => opt.id === 'effort')
    const efforts =
      effortOption?.kind.type === 'select'
        ? effortOption.kind.choices.map((choice) => choice.value)
        : undefined
    return {
      id: model.id,
      label: model.label || model.id,
      ...(efforts ? { efforts } : {})
    }
  })
}

/** Live rows first, then curated and static rows they lack; a row without efforts borrows a later one's. */
function mergeModelOptions(
  ...sources: readonly (readonly AgentModeModelOption[])[]
): readonly AgentModeModelOption[] {
  const merged = new Map<string, AgentModeModelOption>()
  for (const source of sources) {
    for (const model of source) {
      const known = merged.get(model.id)
      if (!known) {
        merged.set(model.id, model)
      } else if (!known.efforts?.length && model.efforts?.length) {
        merged.set(model.id, { ...known, efforts: model.efforts })
      }
    }
  }
  return [...merged.values()]
}

function agentModeModelOptions(
  agent: string,
  live: readonly AgentModeModelOption[] | null | undefined
): readonly AgentModeModelOption[] {
  return mergeModelOptions(
    live ?? [],
    CURATED_FLAGSHIP_MODELS[agent] ?? [],
    staticCatalogModels(agent)
  )
}

function mapWireCatalogModels(
  result: AgentSessionModelCatalogResult | null | undefined
): readonly AgentModeModelOption[] | null {
  if (!result || result.origin === 'unknown' || !result.models?.length) {
    return null
  }
  return result.models.map((model) => ({
    id: model.id,
    label: model.label || model.id,
    efforts: model.efforts?.map((choice) => choice.value),
    supportsUltracode: model.chatEfforts?.some((choice) => choice.value === 'ultracode')
  }))
}

async function fetchLiveCatalogModels(
  agent: string,
  worktreeId: string | null | undefined
): Promise<readonly AgentModeModelOption[] | null> {
  const key = cacheKey(agent, worktreeId)
  const cached = freshLiveCatalog(key)
  if (cached) {
    return cached
  }
  const existing = IN_FLIGHT_FETCHES.get(key)
  if (existing) {
    return existing
  }
  const target = structuredAgentSessionTargetForHost(LOCAL_EXECUTION_HOST_ID)
  if (!target || !isTuiAgent(agent)) {
    return null
  }
  const task = (async (): Promise<readonly AgentModeModelOption[] | null> => {
    try {
      const worktree = worktreeId ? `id:${worktreeId}` : undefined
      const fast = await callStructuredAgentSession<AgentSessionModelCatalogResult>(
        target,
        'agentSession.modelCatalog',
        {
          agent,
          ...(worktree ? { worktree } : {}),
          waitForListing: false
        }
      ).catch(() => null)
      const mappedFast = mapWireCatalogModels(fast)
      if (mappedFast) {
        rememberLiveCatalog(key, mappedFast)
        return mappedFast
      }
      const waited = await callStructuredAgentSession<AgentSessionModelCatalogResult>(
        target,
        'agentSession.modelCatalog',
        {
          agent,
          ...(worktree ? { worktree } : {}),
          waitForListing: true
        }
      ).catch(() => null)
      const mappedWaited = mapWireCatalogModels(waited)
      if (mappedWaited) {
        rememberLiveCatalog(key, mappedWaited)
      }
      return mappedWaited
    } finally {
      IN_FLIGHT_FETCHES.delete(key)
    }
  })()
  IN_FLIGHT_FETCHES.set(key, task)
  return task
}

function buildSnapshot(
  uniqueAgents: readonly string[],
  worktreeId: string | null | undefined
): Record<string, readonly AgentModeModelOption[]> {
  const next: Record<string, readonly AgentModeModelOption[]> = {}
  for (const agent of uniqueAgents) {
    // An expired listing still shows while its re-read runs.
    const live =
      LIVE_CATALOG_CACHE.get(cacheKey(agent, worktreeId)) ??
      LIVE_CATALOG_CACHE.get(cacheKey(agent, null))
    next[agent] = agentModeModelOptions(agent, live?.models)
  }
  return next
}

/**
 * Provides sub-model options per agent CLI: live host `agentSession.modelCatalog` rows (e.g. agy
 * Neon/Carbon) first, then curated flagships and static catalog rows the host did not list.
 */
export function useAgentModeModelCatalog(
  agents: readonly string[],
  worktreeId?: string | null
): Record<string, readonly AgentModeModelOption[]> {
  const normalizedAgents = [...new Set(agents.filter(Boolean))].sort()
  const agentsKey = normalizedAgents.join(',')
  const [modelsByAgent, setModelsByAgent] = useState<
    Record<string, readonly AgentModeModelOption[]>
  >(() => buildSnapshot(normalizedAgents, worktreeId))

  useEffect(() => {
    const list = agentsKey ? agentsKey.split(',') : []
    setModelsByAgent(buildSnapshot(list, worktreeId))
    if (list.length === 0) {
      return
    }
    const controller = new AbortController()
    for (const agent of list) {
      if (freshLiveCatalog(cacheKey(agent, worktreeId))) {
        continue
      }
      void fetchLiveCatalogModels(agent, worktreeId).then((live) => {
        if (!live || controller.signal.aborted) {
          return
        }
        setModelsByAgent((prev) => ({ ...prev, [agent]: agentModeModelOptions(agent, live) }))
      })
    }
    return () => controller.abort()
  }, [agentsKey, worktreeId])

  return modelsByAgent
}
