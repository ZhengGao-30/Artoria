import { toast } from 'sonner'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { useTranslate } from '@/i18n/use-translate'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import { useAppStore } from '@/store'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import { TUI_AGENT_DISPLAY_NAMES } from '../../../../../shared/agent-launch/catalog/tui-agent-display-names'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import {
  AGENT_MODE_SELECTABLE_AGENTS,
  getBuiltInAgentMode
} from '../../../../../shared/agent-modes/agent-mode-presets'
import { launchableModeAgents } from '../../../../../shared/agent-modes/agent-mode-launchable-agents'
import { resolveRouteEndpoint } from '../../../../../shared/agent-modes/agent-mode-routing-compiler'
import {
  normalizeAgentModesSettings,
  resolveProjectAgentMode
} from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type {
  AgentModeEndpoint,
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'
import {
  buildRouteDispatchPrompt,
  concisePermissionText,
  supervisorReviewPrompt
} from './duty-desk-dispatch-prompt'

/** Edits one mode over the freshest settings, so a late undo never writes back a stale snapshot. */
function persistModeById(
  modeId: string,
  updater: (mode: AgentModeProfile) => AgentModeProfile
): void {
  const { settings, updateSettings } = useAppStore.getState()
  const agentModes = normalizeAgentModesSettings(settings?.agentModes)
  void updateSettings({
    agentModes: normalizeAgentModesSettings({
      ...agentModes,
      modes: agentModes.modes.map((mode) => (mode.id === modeId ? updater(mode) : mode))
    })
  })
}

/** The Duty Desk's view of the active (or project-bound) mode and every edit it can make to it. */
export function useDutyDeskModeActions(preferCjk: boolean) {
  const t = useTranslate()
  const settings = useAppStore((s) => s.settings)
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const activeRepoId = useAppStore((s) => s.activeRepoId)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const openSettingsPage = useAppStore((s) => s.openSettingsPage)
  const openSettingsTarget = useAppStore((s) => s.openSettingsTarget)

  const currentProjectId = activeWorktreeId
    ? getRepoIdFromWorktreeId(activeWorktreeId)
    : activeRepoId
  const agentModes = normalizeAgentModesSettings(settings?.agentModes)
  const boundMode = resolveProjectAgentMode(settings, currentProjectId)
  const activeMode =
    agentModes.modes.find((mode) => mode.id === agentModes.activeModeId) ?? agentModes.modes[0]
  const displayMode = boundMode ?? activeMode

  const persistMode = (updater: (mode: AgentModeProfile) => AgentModeProfile): void =>
    persistModeById(displayMode.id, updater)

  const switchMode = (nextModeId: string): void => {
    const nextModes = normalizeAgentModesSettings({ ...agentModes, activeModeId: nextModeId })
    if (currentProjectId) {
      void updateSettings({
        agentModes: nextModes,
        agentModeProjectBindings: {
          ...settings?.agentModeProjectBindings,
          [currentProjectId]: nextModeId
        }
      })
      return
    }
    void updateSettings({ agentModes: nextModes })
  }

  const bindProject = (): void => {
    if (!currentProjectId) {
      return
    }
    void updateSettings({
      agentModeProjectBindings: {
        ...settings?.agentModeProjectBindings,
        [currentProjectId]: displayMode.id
      }
    })
  }

  const resetBuiltIn = (): void => {
    const fresh = getBuiltInAgentMode(displayMode.id)
    if (fresh) {
      persistMode(() => fresh)
    }
  }

  const setCheckIn = (minutes: number): void => {
    if (Number.isFinite(minutes)) {
      persistMode((mode) => ({ ...mode, supervisorCheckInMinutes: minutes }))
    }
  }

  const updateFrontDesk = (frontDesk: AgentModeEndpoint): void =>
    persistMode((mode) => ({ ...mode, frontDesk }))

  const updateRoute = (
    routeId: string,
    updater: (route: AgentModeRouteRule) => AgentModeRouteRule
  ): void => {
    persistMode((mode) => ({
      ...mode,
      routes: mode.routes.map((route) => (route.id === routeId ? updater(route) : route))
    }))
  }

  const addRoute = (route: AgentModeRouteRule): void =>
    persistMode((mode) => ({ ...mode, routes: [...mode.routes, route] }))

  const deleteRoute = (route: AgentModeRouteRule): void => {
    const modeId = displayMode.id
    const title = splitBilingualLabel(route.label, preferCjk).primary
    const originalIndex = displayMode.routes.findIndex((item) => item.id === route.id)
    persistModeById(modeId, (mode) => ({
      ...mode,
      routes: mode.routes.filter((item) => item.id !== route.id)
    }))
    toast.success(
      t('dutyDesk.modeFormation.routeDeleted', '已删除「{{route}}」', { route: title }),
      {
        action: {
          label: t('dutyDesk.modeFormation.undo', '撤销'),
          onClick: () =>
            persistModeById(modeId, (mode) => {
              if (mode.routes.some((item) => item.id === route.id)) {
                return mode
              }
              const nextRoutes = [...mode.routes]
              const insertAt =
                originalIndex === -1
                  ? nextRoutes.length
                  : Math.min(originalIndex, nextRoutes.length)
              nextRoutes.splice(insertAt, 0, route)
              return { ...mode, routes: nextRoutes }
            })
        }
      }
    )
  }

  const openModeSettings = (): void => {
    openSettingsTarget({ pane: 'agent-modes', repoId: null })
    openSettingsPage()
  }

  const dispatchPromptToFrontDesk = (
    prompt: string,
    successMessage: string,
    copyMessage: string
  ): void => {
    const frontDeskAgent = displayMode.frontDesk.agent
    if (activeWorktreeId && isTuiAgent(frontDeskAgent)) {
      const outcome = launchAgentInNewTabWithOutcome({
        requestId: createNonSecureContextUuid(),
        worktreeId: activeWorktreeId,
        agent: frontDeskAgent,
        prompt,
        launchSource: 'sidebar'
      })
      if (outcome && !('refused' in outcome)) {
        toast.success(successMessage)
        return
      }
    }
    void window.api.ui.writeClipboardText(prompt).then(
      () => toast.success(copyMessage),
      () => toast.error(t('dutyDesk.modeFormation.copyFailed', '复制派发指令失败'))
    )
  }

  const agentLabelOf = (agent: string): string =>
    AGENT_MODE_SELECTABLE_AGENTS.find((item) => item.id === agent)?.label ?? agent

  const dispatchRoute = (configured: AgentModeRouteRule): void => {
    // The same fallback the compiled protocol uses, so ▶ never names an agent turned off in Settings.
    const resolved = resolveRouteEndpoint(
      configured,
      launchableModeAgents(settings?.disabledTuiAgents)
    )
    const route = { ...configured, endpoint: resolved.endpoint }
    const routeTitle = splitBilingualLabel(route.label, preferCjk).primary
    const prompt = buildRouteDispatchPrompt({
      modeTitle: splitBilingualLabel(displayMode.name, preferCjk).primary,
      route,
      agentLabel: agentLabelOf(route.endpoint.agent),
      ...(resolved.unavailablePrimary
        ? { unavailablePrimaryLabel: agentLabelOf(resolved.unavailablePrimary) }
        : {}),
      permissionText: concisePermissionText(route.permissionScope, preferCjk),
      presetRoute:
        getBuiltInAgentMode(displayMode.id)?.routes.find((item) => item.id === route.id) ?? null,
      quickActionPrompt: displayMode.quickActions.find((action) => action.routeId === route.id)
        ?.prompt,
      preferCjk
    })
    const frontDeskLabel = isTuiAgent(displayMode.frontDesk.agent)
      ? (TUI_AGENT_DISPLAY_NAMES[displayMode.frontDesk.agent] ?? displayMode.frontDesk.agent)
      : displayMode.frontDesk.agent
    dispatchPromptToFrontDesk(
      prompt,
      t('dutyDesk.modeFormation.dispatched', '已向 {{agent}} 派发「{{route}}」', {
        agent: frontDeskLabel,
        route: routeTitle
      }),
      t(
        'dutyDesk.modeFormation.copiedDispatch',
        '已复制「{{route}}」派发指令，粘贴到聊天即可执行',
        {
          route: routeTitle
        }
      )
    )
  }

  const runSupervisorReview = (): void =>
    dispatchPromptToFrontDesk(
      supervisorReviewPrompt(preferCjk),
      t('dutyDesk.modeFormation.reviewTriggered', '已唤醒前台主控执行一次进度巡检'),
      t('dutyDesk.modeFormation.reviewCopied', '已复制巡检指令，粘贴到聊天即可执行')
    )

  return {
    activeWorktreeId,
    agentModes,
    displayMode,
    showUnboundNotice: Boolean(currentProjectId && !boundMode),
    switchMode,
    bindProject,
    resetBuiltIn,
    setCheckIn,
    updateFrontDesk,
    updateRoute,
    addRoute,
    deleteRoute,
    dispatchRoute,
    runSupervisorReview,
    openModeSettings
  }
}
