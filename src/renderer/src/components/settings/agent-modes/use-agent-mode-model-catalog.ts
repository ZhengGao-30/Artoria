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

const LIVE_CATALOG_CACHE = new Map<string, readonly AgentModeModelOption[]>()
const IN_FLIGHT_FETCHES = new Map<string, Promise<readonly AgentModeModelOption[] | null>>()

function cacheKey(agent: string, worktreeId: string | null | undefined): string {
  return `${worktreeId ?? 'global'}:${agent}`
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
  const cached = LIVE_CATALOG_CACHE.get(key)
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
        LIVE_CATALOG_CACHE.set(key, mappedFast)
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
        LIVE_CATALOG_CACHE.set(key, mappedWaited)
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
    next[agent] =
      LIVE_CATALOG_CACHE.get(cacheKey(agent, worktreeId)) ??
      LIVE_CATALOG_CACHE.get(cacheKey(agent, null)) ??
      staticCatalogModels(agent)
  }
  return next
}

/**
 * Provides sub-model options per agent CLI, seeded synchronously from static catalogs and
 * enriched asynchronously from live host `agentSession.modelCatalog` probes (e.g. agy Neon/Carbon).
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
      if (LIVE_CATALOG_CACHE.has(cacheKey(agent, worktreeId))) {
        continue
      }
      void fetchLiveCatalogModels(agent, worktreeId).then((live) => {
        if (!live || controller.signal.aborted) {
          return
        }
        setModelsByAgent((prev) => ({ ...prev, [agent]: live }))
      })
    }
    return () => controller.abort()
  }, [agentsKey, worktreeId])

  return modelsByAgent
}
