import { useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { openCustomBayWorkshop } from '@/components/agent-modes/custom-bay-workshop-store'
import { ModeAiAssistBar } from '@/components/agent-modes/ModeAiAssistBar'
import { AgentModeKnightAvatar } from '@/components/settings/agent-modes/agent-mode-knights'
import { useAgentModeModelCatalog } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { DutyDeskAddRouteCard } from './DutyDeskAddRouteCard'
import { DutyDeskEndpointControls } from './DutyDeskEndpointControls'
import { DutyDeskModeHeader } from './DutyDeskModeHeader'
import { DutyDeskRouteCard } from './DutyDeskRouteCard'
import { useDutyDeskModeActions } from './use-duty-desk-mode-actions'

type FormationPanel = 'none' | 'add' | 'ai'

/**
 * Right-sidebar Duty Desk section showing the active bay/mode's Front-Desk and specialist routes
 * with instant inline agent/sub-model/effort/ultracode swapping, scheduled supervisor review,
 * 1-click reset to built-in defaults, and an inline AI assistant that previews route edits.
 */
export function DutyDeskModeFormation(): React.JSX.Element {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const actions = useDutyDeskModeActions(preferCjk)
  const { displayMode, activeWorktreeId } = actions
  const [panel, setPanel] = useState<FormationPanel>('none')
  const togglePanel = (next: Exclude<FormationPanel, 'none'>): void =>
    setPanel((current) => (current === next ? 'none' : next))

  const modelsByAgent = useAgentModeModelCatalog(
    [displayMode.frontDesk.agent, ...displayMode.routes.map((route) => route.endpoint.agent)],
    activeWorktreeId
  )

  return (
    <section className="duty-desk-section duty-desk-mode-section">
      <DutyDeskModeHeader
        modes={actions.agentModes.modes}
        displayMode={displayMode}
        preferCjk={preferCjk}
        showUnboundNotice={actions.showUnboundNotice}
        onSwitchMode={actions.switchMode}
        onResetBuiltIn={actions.resetBuiltIn}
        onEditInWorkshop={() =>
          openCustomBayWorkshop({ initialTab: 'manual', editingModeId: displayMode.id })
        }
        onOpenSettings={actions.openModeSettings}
        onSetCheckIn={actions.setCheckIn}
        onReviewNow={actions.runSupervisorReview}
        onBindProject={actions.bindProject}
      />

      <div className="duty-desk-mode-card duty-desk-mode-lead">
        <div className="duty-desk-mode-card-top">
          <div className="flex min-w-0 items-center gap-1.5">
            <AgentModeKnightAvatar agent={displayMode.frontDesk.agent} size={18} />
            <span className="truncate text-xs font-medium">
              {t('dutyDesk.modeFormation.frontDesk', '前台对话')}
            </span>
          </div>
          <span className="duty-desk-mode-badge">
            {t('dutyDesk.modeFormation.frontDeskTag', '唯一交互')}
          </span>
        </div>
        <DutyDeskEndpointControls
          endpoint={displayMode.frontDesk}
          models={modelsByAgent[displayMode.frontDesk.agent] ?? []}
          agentAriaLabel={t('dutyDesk.modeFormation.frontDeskAgent', '前台对话模型')}
          effortAriaLabel={t('dutyDesk.modeFormation.frontDeskEffort', '前台思考深度')}
          modelAriaLabel={t('dutyDesk.modeFormation.frontDeskSubModel', '前台子模型')}
          onChange={actions.updateFrontDesk}
        />
      </div>

      <div className="duty-desk-mode-list">
        {displayMode.routes.map((route) => (
          <DutyDeskRouteCard
            key={route.id}
            route={route}
            preferCjk={preferCjk}
            models={modelsByAgent[route.endpoint.agent] ?? []}
            onDispatch={() => actions.dispatchRoute(route)}
            onDelete={() => actions.deleteRoute(route)}
            onToggleEnabled={(enabled) =>
              actions.updateRoute(route.id, (current) => ({ ...current, enabled }))
            }
            onChangeEndpoint={(endpoint) =>
              actions.updateRoute(route.id, (current) => ({ ...current, endpoint }))
            }
          />
        ))}
      </div>

      {panel === 'add' ? (
        <DutyDeskAddRouteCard
          preferCjk={preferCjk}
          worktreeId={activeWorktreeId}
          onAdd={actions.addRoute}
          onClose={() => setPanel('none')}
        />
      ) : null}

      <div className="duty-desk-mode-actions">
        <button
          type="button"
          className="duty-desk-add-route-btn"
          aria-expanded={panel === 'add'}
          onClick={() => togglePanel('add')}
        >
          <Plus className="size-3.5" />
          <span>{t('dutyDesk.modeFormation.addRoute', '新增分工')}</span>
        </button>
        <button
          type="button"
          className="duty-desk-ai-route-btn"
          aria-expanded={panel === 'ai'}
          onClick={() => togglePanel('ai')}
        >
          <Sparkles className="size-3.5" />
          <span>{t('dutyDesk.modeFormation.aiAssist', 'Tune with AI')}</span>
        </button>
      </div>

      {panel === 'ai' ? (
        <ModeAiAssistBar
          key={displayMode.id}
          mode={displayMode}
          variant="duty-desk"
          worktreeId={activeWorktreeId}
          onClose={() => setPanel('none')}
        />
      ) : null}

      <p className="duty-desk-mode-hint">
        {t(
          'dutyDesk.modeFormation.hint',
          '修改即时保存，Worker 完成后会自动汇报，定时审查也会按周期巡检进度。'
        )}
      </p>
    </section>
  )
}
