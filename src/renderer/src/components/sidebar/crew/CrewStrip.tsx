import './crew.css'
import type React from 'react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { animeAvatarIdForAgentName } from '@/assets/anime/anime-assets'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import type { AppState } from '@/store/types'
import { isTuiAgentEnabled } from '../../../../../shared/agent-launch/catalog/tui-agent-selection'
import {
  KNIGHTS,
  KNIGHT_AGENT,
  crewStatus,
  knightForAvatar,
  type Knight,
  type KnightStatus
} from './crew-status'

// One primitive so the strip re-renders only when a knight's status changes, not on every status write.
function selectCrewKey(state: AppState): string {
  const sessions = Array.from(state.agentStatusByPaneKey.values(), (entry) => ({
    knight: knightForAvatar(animeAvatarIdForAgentName(entry.agentType)),
    state: entry.state
  }))
  const status = crewStatus(sessions)
  return KNIGHTS.map((knight) => status[knight]).join(',')
}

/** Start a conversation with this knight in the current workspace, or open the composer when there is none. */
function summon(knight: Knight): void {
  const state = useAppStore.getState()
  const worktreeId = state.activeWorktreeId
  if (!worktreeId) {
    state.openModal('new-workspace-composer', { telemetrySource: 'sidebar' })
    return
  }
  launchAgentInNewTabWithOutcome({
    requestId: createNonSecureContextUuid(),
    agent: KNIGHT_AGENT[knight],
    worktreeId,
    launchSource: 'tab_bar_quick_launch'
  })
}

/** Agent team: the six agents with a status dot each, pinned at the star map's foot. */
export function CrewStrip(): React.JSX.Element {
  const t = useTranslate()
  const key = useAppStore(selectCrewKey)
  const disabledAgents = useAppStore((s) => s.settings?.disabledTuiAgents)
  const statuses = key.split(',') as KnightStatus[]
  const off = KNIGHTS.map((knight) => !isTuiAgentEnabled(KNIGHT_AGENT[knight], disabledAgents))
  const working = statuses.filter((status) => status === 'working').length
  // A knight turned off in Settings is neither out nor standing by.
  const standing = statuses.filter((status, index) => status !== 'working' && !off[index]).length
  const statusLabel = (status: KnightStatus): string =>
    status === 'working'
      ? t('artoria.wp2.crew.working', 'Working')
      : status === 'done'
        ? t('artoria.wp2.crew.done', 'Finished')
        : t('artoria.wp2.crew.idle', 'Standing by')
  return (
    <section className="sky-crew" aria-label={t('artoria.wp2.crew.title', 'The agent team')}>
      <header className="sky-crew-head">
        <h2 className="sky-crew-title">{t('artoria.g3.crew.title', 'Agents')}</h2>
        <span className="sky-crew-summary">
          {t('artoria.wp2.crew.summary', '{{working}} working · {{standing}} standing by', {
            working,
            standing
          })}
        </span>
      </header>
      <div className="sky-crew-row">
        {KNIGHTS.map((knight, index) => {
          const status = statuses[index] ?? 'idle'
          const name = getAgentLabel(KNIGHT_AGENT[knight])
          // Turned off in Settings › 智能体: dimmed, and not summoned from here.
          const knightOff = off[index]
          return (
            <Tooltip key={knight}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="sky-crew-knight"
                  data-agent={knight}
                  data-status={status}
                  data-off={knightOff ? '' : undefined}
                  aria-disabled={knightOff || undefined}
                  aria-label={t('artoria.wp2.crew.summon', 'Start a conversation with {{name}}', {
                    name
                  })}
                  onClick={() => (knightOff ? undefined : summon(knight))}
                >
                  <AgentIcon agent={KNIGHT_AGENT[knight]} size={28} />
                  <s aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={6}>
                {name} ·{' '}
                {knightOff
                  ? t('artoria.r4c2.crew.off', 'Turned off in Settings')
                  : statusLabel(status)}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </section>
  )
}
