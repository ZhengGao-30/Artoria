import { Activity, CornerDownRight, Zap } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { AgentModeKnightAvatar } from '@/components/settings/agent-modes/agent-mode-knights'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import {
  normalizeAgentModesSettings,
  resolveProjectAgentMode
} from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'

const MAX_CREW_ROWS = 8

function entrySortRank(entry: AgentStatusEntry): number {
  if (entry.state === 'working') {
    return 0
  }
  if (entry.state === 'waiting' || entry.state === 'blocked') {
    return 1
  }
  return 2
}

function liveStateText(state: AgentStatusEntry['state'], t: Translate): string {
  switch (state) {
    case 'working':
      return t('dutyDesk.liveCrew.working', '干活中')
    case 'waiting':
    case 'blocked':
      return t('dutyDesk.liveCrew.waiting', '等你确认')
    default:
      return t('dutyDesk.liveCrew.idle', '待命中')
  }
}

function childStateText(state: string, t: Translate): string {
  switch (state) {
    case 'working':
    case 'running':
      return t('dutyDesk.liveCrew.childRunning', '执行中')
    case 'waiting':
    case 'blocked':
      return t('dutyDesk.liveCrew.waiting', '等你确认')
    default:
      return t('dutyDesk.liveCrew.childDone', '已完成')
  }
}

function roleLabelForEntry(
  entry: AgentStatusEntry,
  frontDeskAgent: string,
  t: Translate
): string {
  if (entry.orchestration?.dispatchId) {
    return entry.orchestration.displayName?.trim() || t('dutyDesk.liveCrew.worker', '后台专家')
  }
  if (
    (entry.terminalHandle && entry.orchestration?.coordinatorHandle === entry.terminalHandle) ||
    entry.agentType === frontDeskAgent
  ) {
    return t('dutyDesk.liveCrew.frontDesk', '前台主控')
  }
  return t('dutyDesk.liveCrew.session', '协作会话')
}

function actionSummaryForEntry(entry: AgentStatusEntry, t: Translate): string {
  if (entry.state === 'working' && entry.toolName) {
    return entry.toolInput ? `${entry.toolName} · ${entry.toolInput}` : entry.toolName
  }
  if (entry.orchestration?.taskTitle?.trim()) {
    return entry.orchestration.taskTitle.trim()
  }
  if (entry.prompt.trim()) {
    return entry.prompt.trim()
  }
  return t('dutyDesk.liveCrew.standbyDetail', '待命中，等待新指令')
}

function formatAgentName(agentType: string | undefined): string {
  if (!agentType) {
    return formatAgentTypeLabel(null)
  }
  return (
    AGENT_MODE_SELECTABLE_AGENTS.find((item) => item.id === agentType)?.label ??
    formatAgentTypeLabel(agentType)
  )
}

/**
 * Live multi-agent crew monitor inside the Right Sidebar Duty Desk: shows every active
 * Front-Desk coordinator and background specialist worker in the current project, what tool
 * or task each is executing right now, and lets the user jump to any tab on click.
 */
export function DutyDeskLiveCrew(): React.JSX.Element {
  const t = useTranslate()
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const activeRepoId = useAppStore((s) => s.activeRepoId)
  const settings = useAppStore((s) => s.settings)
  const currentProjectId = activeWorktreeId ? getRepoIdFromWorktreeId(activeWorktreeId) : activeRepoId

  const agentModes = normalizeAgentModesSettings(settings?.agentModes)
  const boundMode = resolveProjectAgentMode(settings, currentProjectId)
  const activeMode =
    boundMode ??
    agentModes.modes.find((mode) => mode.id === agentModes.activeModeId) ??
    agentModes.modes[0]

  const entries = useAppStore(
    useShallow((s) => {
      const matched: AgentStatusEntry[] = []
      for (const entry of s.agentStatusByPaneKey?.values() ?? []) {
        const sameWorktree = activeWorktreeId && entry.worktreeId === activeWorktreeId
        const sameRepo =
          currentProjectId &&
          entry.worktreeId &&
          getRepoIdFromWorktreeId(entry.worktreeId) === currentProjectId
        if (!sameWorktree && !sameRepo && (activeWorktreeId || currentProjectId)) {
          continue
        }
        matched.push(entry)
      }
      matched.sort((a, b) => {
        const rankDiff = entrySortRank(a) - entrySortRank(b)
        return rankDiff !== 0 ? rankDiff : b.updatedAt - a.updatedAt
      })
      return matched.slice(0, MAX_CREW_ROWS)
    })
  )

  const handleFocusEntry = (entry: AgentStatusEntry): void => {
    if (!entry.tabId) {
      return
    }
    const store = useAppStore.getState()
    const targetWorktreeId = entry.worktreeId ?? activeWorktreeId
    const buckets = targetWorktreeId
      ? [store.unifiedTabsByWorktree[targetWorktreeId] ?? []]
      : Object.values(store.unifiedTabsByWorktree)
    const unified = buckets
      .flat()
      .find((item) => item.id === entry.tabId || item.entityId === entry.tabId)
    if (unified) {
      store.activateTab(
        unified.id,
        targetWorktreeId ? { worktreeId: targetWorktreeId } : undefined
      )
      return
    }
    store.setActiveTab(entry.tabId)
  }

  return (
    <section className="duty-desk-section duty-desk-live-section">
      <header>
        <h3 className="duty-desk-title flex items-center gap-1.5">
          <Activity className="size-3.5 text-muted-foreground" aria-hidden />
          {t('dutyDesk.liveCrew.title', '实时协作实况')}
        </h3>
        <span className="duty-desk-count">{entries.length}</span>
      </header>
      {entries.length === 0 ? (
        <p className="duty-desk-empty">
          {t(
            'dutyDesk.liveCrew.empty',
            '当前暂无运行中的 Agent，在聊天里提需求或点下方分工「派发」即可看到实时进度。'
          )}
        </p>
      ) : (
        <div className="duty-desk-live-list">
          {entries.map((entry) => {
            const agentId = entry.agentType ?? 'unknown'
            const roleLabel = roleLabelForEntry(entry, activeMode.frontDesk.agent, t)
            const actionSummary = actionSummaryForEntry(entry, t)
            const activeTool = entry.state === 'working' && Boolean(entry.toolName)
            const children = entry.children?.slice(0, 3) ?? []
            return (
              <button
                key={entry.paneKey}
                type="button"
                className="duty-desk-live-row"
                data-state={entry.state}
                disabled={!entry.tabId}
                onClick={() => handleFocusEntry(entry)}
              >
                <div className="duty-desk-live-row-top">
                  <AgentModeKnightAvatar agent={agentId} size={18} />
                  <span className="duty-desk-live-agent">{formatAgentName(entry.agentType)}</span>
                  <span className="duty-desk-mode-badge">{roleLabel}</span>
                  <span className="duty-desk-live-state" data-state={entry.state}>
                    <i aria-hidden />
                    {liveStateText(entry.state, t)}
                  </span>
                </div>
                <p className="duty-desk-live-detail" title={actionSummary}>
                  {activeTool ? <Zap className="size-3 shrink-0" aria-hidden /> : null}
                  <span>{actionSummary}</span>
                </p>
                {children.length > 0 ? (
                  <div className="duty-desk-live-children">
                    {children.map((child) => (
                      <div key={String(child.id)} className="duty-desk-live-child">
                        <CornerDownRight className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">
                          {child.name ?? child.description ?? formatAgentName(child.agentType)}
                        </span>
                        <em>{childStateText(child.state, t)}</em>
                      </div>
                    ))}
                  </div>
                ) : null}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
