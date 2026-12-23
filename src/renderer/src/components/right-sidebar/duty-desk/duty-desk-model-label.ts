import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import {
  getAccountSlotIds,
  getActiveAccountSlotId,
  type AccountSlotProvider,
  type AccountSlotSettings,
  type AccountSlotUsage
} from '@/components/status-bar/accounts/account-slot-order'
import { formatAccountSlotLabel } from '@/components/status-bar/accounts/account-slot-summary'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import {
  normalizeAgentModesSettings,
  resolveProjectAgentMode
} from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type {
  AgentModeProfile,
  AgentModeRouteRule,
  AgentModesGlobalSettings
} from '../../../../../shared/agent-modes/agent-mode-types'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'

const EFFORT_SUFFIX_PATTERN = /[-:](none|minimal|low|medium|high|xhigh|max)$/i
const MAX_FALLBACK_BADGE_LENGTH = 24

function titleCaseToken(token: string): string {
  if (!token) {
    return token
  }
  return `${token.charAt(0).toUpperCase()}${token.slice(1).toLowerCase()}`
}

/**
 * Formats a raw provider/CLI model slug into a compact, unmistakable sub-model badge
 * for the Duty Desk Live Crew and Dome nameplate.
 */
export function formatLiveCrewModelBadge(rawModel: string | null | undefined): string | null {
  const trimmed = rawModel?.trim()
  if (!trimmed) {
    return null
  }
  const slashIndex = trimmed.lastIndexOf('/')
  const finalSegment = slashIndex !== -1 ? trimmed.slice(slashIndex + 1) || trimmed : trimmed
  const stripped = finalSegment.replace(EFFORT_SUFFIX_PATTERN, '') || finalSegment
  const lower = stripped.toLowerCase()

  if (lower.startsWith('claude-opus-5-6')) {
    return 'Opus 5.6'
  }
  if (lower.startsWith('claude-opus-5-5')) {
    return 'Opus 5.5'
  }
  const claudeOpusVer = /^claude-opus-(\d+)-(\d+)/.exec(lower)
  if (claudeOpusVer) {
    return `Opus ${claudeOpusVer[1]}.${claudeOpusVer[2]}`
  }
  if (lower === 'opus') {
    return 'Opus'
  }

  if (lower.startsWith('claude-fable-5-2')) {
    return 'Fable 5.2'
  }
  const claudeFableVer = /^claude-fable-(\d+)-(\d+)/.exec(lower)
  if (claudeFableVer) {
    return `Fable ${claudeFableVer[1]}.${claudeFableVer[2]}`
  }
  if (lower === 'fable') {
    return 'Fable'
  }

  if (lower.startsWith('claude-sonnet-5-6')) {
    return 'Sonnet 5.6'
  }
  if (lower.startsWith('claude-sonnet-5-5')) {
    return 'Sonnet 5.5'
  }
  const claudeSonnetVer = /^claude-sonnet-(\d+)-(\d+)/.exec(lower)
  if (claudeSonnetVer) {
    return `Sonnet ${claudeSonnetVer[1]}.${claudeSonnetVer[2]}`
  }
  if (lower === 'sonnet') {
    return 'Sonnet'
  }

  if (lower.startsWith('claude-haiku-5-5')) {
    return 'Haiku 5.5'
  }
  const claudeHaikuVer = /^claude-haiku-(\d+)-(\d+)/.exec(lower)
  if (claudeHaikuVer) {
    return `Haiku ${claudeHaikuVer[1]}.${claudeHaikuVer[2]}`
  }
  if (lower === 'haiku') {
    return 'Haiku'
  }

  if (lower.startsWith('gemini-4-carbon')) {
    return 'Gemini Carbon'
  }
  if (lower.startsWith('gemini-4-neon')) {
    return 'Gemini Neon'
  }
  if (lower.startsWith('gemini-4-helium') || lower.startsWith('gemini-helium')) {
    return 'Gemini Helium'
  }
  if (lower.startsWith('gemini-4-hydrogen') || lower.startsWith('gemini-hydrogen')) {
    return 'Gemini Hydrogen'
  }
  if (lower.startsWith('gemini-pro-orchestrator-neon')) {
    return 'Orchestrator Neon'
  }
  if (lower.startsWith('gemini-pro-orchestrator')) {
    return 'Orchestrator Carbon'
  }

  const geminiPro = /^gemini-(\d+(?:\.\d+)?)-pro/.exec(lower)
  if (geminiPro) {
    return `Gemini ${geminiPro[1]} Pro`
  }
  const geminiFlashLite = /^gemini-(\d+(?:\.\d+)?)-flash-lite/.exec(lower)
  if (geminiFlashLite) {
    return `Gemini ${geminiFlashLite[1]} Flash-Lite`
  }
  const geminiFlash = /^gemini-(\d+(?:\.\d+)?)-flash/.exec(lower)
  if (geminiFlash) {
    return `Gemini ${geminiFlash[1]} Flash`
  }

  const gptVariant = /^gpt-(\d+(?:\.\d+)?)-([a-z0-9]+)/.exec(lower)
  if (gptVariant) {
    return `GPT-${gptVariant[1]} ${titleCaseToken(gptVariant[2])}`
  }
  const gptBare = /^gpt-(\d+(?:\.\d+)?)$/.exec(lower)
  if (gptBare) {
    return `GPT-${gptBare[1]}`
  }

  if (lower.startsWith('deepseek-reasoner')) {
    return 'DeepSeek R1'
  }
  if (lower.startsWith('deepseek-chat')) {
    return 'DeepSeek V3'
  }

  return stripped.length > MAX_FALLBACK_BADGE_LENGTH
    ? `${stripped.slice(0, MAX_FALLBACK_BADGE_LENGTH - 1)}…`
    : stripped
}

function routeMatchesWorkerMetadata(
  route: AgentModeRouteRule,
  displayName: string,
  taskTitle: string
): boolean {
  const haystacks = [displayName.toLowerCase(), taskTitle.toLowerCase()].filter(Boolean)
  if (haystacks.length === 0) {
    return false
  }
  const zhTitle = splitBilingualLabel(route.label, true).primary.trim().toLowerCase()
  const enTitle = splitBilingualLabel(route.label, false).primary.trim().toLowerCase()
  const candidates = [route.id.trim().toLowerCase(), zhTitle, enTitle].filter(Boolean)
  return candidates.some((needle) => haystacks.some((haystack) => haystack.includes(needle)))
}

/**
 * Resolves the raw model ID for a Live Crew or Dome status entry, falling back to the
 * active Bay Formation's locked Front-Desk or matching specialist route model before the
 * provider echoes its runtime model string.
 */
export function resolveLiveCrewRawModel(
  entry: Pick<AgentStatusEntry, 'model' | 'agentType' | 'orchestration'>,
  activeMode: AgentModeProfile | null | undefined
): string | null {
  const reported = entry.model?.trim()
  if (reported) {
    return reported
  }
  if (!activeMode || !entry.agentType) {
    return null
  }

  if (entry.orchestration?.dispatchId) {
    const enabledRoutes = (activeMode.routes ?? []).filter((route) => route.enabled)
    const displayName = entry.orchestration.displayName?.trim() ?? ''
    const taskTitle = entry.orchestration.taskTitle?.trim() ?? ''
    for (const route of enabledRoutes) {
      const model = route.endpoint.model.trim()
      if (
        route.endpoint.agent === entry.agentType &&
        model &&
        routeMatchesWorkerMetadata(route, displayName, taskTitle)
      ) {
        return model
      }
    }
    const agentRoutes = enabledRoutes.filter((route) => route.endpoint.agent === entry.agentType)
    if (agentRoutes.length > 0) {
      const uniqueModels = new Set(agentRoutes.map((route) => route.endpoint.model.trim()))
      if (uniqueModels.size === 1) {
        const [onlyModel] = uniqueModels
        if (onlyModel) {
          return onlyModel
        }
      }
    }
    return null
  }

  if (entry.agentType === activeMode.frontDesk.agent) {
    return activeMode.frontDesk.model.trim() || null
  }

  return null
}

export function formatLiveCrewAgentName(agentType: string | undefined): string {
  if (!agentType) {
    return formatAgentTypeLabel(null)
  }
  return (
    AGENT_MODE_SELECTABLE_AGENTS.find((item) => item.id === agentType)?.label ??
    formatAgentTypeLabel(agentType)
  )
}

function accountSlotProvider(agentType: string | undefined): AccountSlotProvider | null {
  return agentType === 'claude' || agentType === 'codex' || agentType === 'antigravity'
    ? agentType
    : null
}

export type LiveCrewAccountSlot = {
  accountId: string
  slotLabel: string
  tooltip: string
  /** False while only one account is saved: as in the usage strip, it needs no number. */
  numbered: boolean
}

/** The saved account a crew row runs on, by slot number only: the sidebar shows on shared screens,
 *  so neither the pill nor its tooltip carries an email. */
export function resolveLiveCrewAccountSlot(
  entry: Pick<AgentStatusEntry, 'agentType' | 'accountId'> &
    Partial<Pick<AgentStatusEntry, 'orchestration' | 'connectionId'>>,
  settings: AccountSlotSettings | null | undefined,
  rateLimits: AccountSlotUsage | null | undefined,
  preferCjk: boolean
): LiveCrewAccountSlot | null {
  const provider = accountSlotProvider(entry.agentType)
  if (!provider) {
    return null
  }
  // Why: a dispatched worker may be on any account and a remote chat on its host's, so only this
  // device's own chats can be assumed to follow the selected one.
  const followsSelection = !entry.orchestration?.dispatchId && !entry.connectionId
  const accountId =
    entry.accountId ??
    (followsSelection ? getActiveAccountSlotId(provider, settings, rateLimits) : null)
  const slotIds = getAccountSlotIds(provider, settings, rateLimits)
  const index = accountId ? slotIds.indexOf(accountId) : -1
  if (!accountId || index === -1) {
    return null
  }
  const slotLabel = formatAccountSlotLabel(index, preferCjk)
  return {
    accountId,
    slotLabel,
    tooltip: `${slotLabel} · ${formatLiveCrewAgentName(entry.agentType)}`,
    numbered: slotIds.length > 1
  }
}

/** Resolves the bound project mode or active global bay for Duty Desk views. */
export function resolveActiveDutyDeskMode(
  settings: AgentModesGlobalSettings | null | undefined,
  activeWorktreeId: string | null | undefined,
  activeRepoId: string | null | undefined
): AgentModeProfile {
  const currentProjectId = activeWorktreeId
    ? getRepoIdFromWorktreeId(activeWorktreeId)
    : activeRepoId
  const agentModes = normalizeAgentModesSettings(settings?.agentModes)
  const boundMode = resolveProjectAgentMode(settings, currentProjectId)
  return (
    boundMode ??
    agentModes.modes.find((mode) => mode.id === agentModes.activeModeId) ??
    agentModes.modes[0]
  )
}
