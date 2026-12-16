import type React from 'react'
import { PanelLeft } from 'lucide-react'
import { AnimeMoodAvatar } from '@/components/anime/AnimeMoodAvatar'
import type { AnimeMascotMood } from '@/components/anime/use-anime-mascot-mood'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { KNIGHT_AGENT, type Knight } from '../sidebar/crew/crew-status'
import type { DeskPetBay, DeskPetRow, DeskPetRowState } from './desk-pet-team'
import { deskPetSummary } from './use-desk-pet-voice'

const FACE: Record<DeskPetRowState, AnimeMascotMood> = {
  working: 'working',
  waiting: 'oops',
  done: 'happy',
  interrupted: 'neutral',
  failed: 'oops'
}

function stateLabel(state: DeskPetRowState, t: Translate): string {
  switch (state) {
    case 'working':
      return t('artoria.pet.state.working', 'Working')
    case 'waiting':
      return t('artoria.pet.state.waiting', 'Needs you')
    case 'done':
      return t('artoria.pet.state.done', 'Done')
    case 'interrupted':
      return t('artoria.pet.state.interrupted', 'Interrupted')
    case 'failed':
      return t('artoria.pet.state.failed', 'Failed')
  }
}

function bayLabel(bay: DeskPetBay, t: Translate): string {
  return bay === 'research'
    ? t('artoria.pet.bay.research', 'Research bay')
    : bay === 'engineering'
      ? t('artoria.pet.bay.engineering', 'Engineering bay')
      : bay === 'other'
        ? t('artoria.pet.bay.other', 'Other')
        : t('artoria.pet.bay.none', 'No bay')
}

function OverviewRow({
  row,
  onOpen
}: {
  row: DeskPetRow
  onOpen: (row: DeskPetRow) => void
}): React.JSX.Element {
  const t = useTranslate()
  const place = [row.workspaceName, row.projectName].filter(Boolean).join(' · ')
  return (
    <li>
      <button
        type="button"
        className="desk-pet-row"
        disabled={!row.worktreeId || !row.tabId}
        onClick={() => onOpen(row)}
      >
        <AnimeMoodAvatar
          agent={row.agentType}
          mood={FACE[row.state]}
          size={28}
          className="desk-pet-row-avatar"
        />
        <span className="desk-pet-row-text">
          <span className="desk-pet-row-head">
            <b>{row.agentName}</b>
            <Badge className="desk-pet-chip" data-state={row.state}>
              {stateLabel(row.state, t)}
            </Badge>
          </span>
          <span className="desk-pet-row-meta">
            {place || t('artoria.pet.row.noWorkspace', 'Workspace not reported')}
          </span>
          {row.step ? <span className="desk-pet-row-step">{row.step}</span> : null}
        </span>
      </button>
    </li>
  )
}

/** The whole agent team at a glance: every live session by bay, then who is standing by. */
export function DeskPetOverview({
  rows,
  standby,
  docked,
  onOpenRow,
  onDock
}: {
  rows: readonly DeskPetRow[]
  standby: readonly Knight[]
  docked: boolean
  onOpenRow: (row: DeskPetRow) => void
  onDock: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const bays: DeskPetBay[] = ['research', 'engineering', 'other', null]
  return (
    <div className="desk-pet-overview">
      <header className="desk-pet-overview-head">
        <h2>{t('artoria.pet.overview.title', 'Agent team')}</h2>
        {rows.length > 0 ? <span>{deskPetSummary(rows, t)}</span> : null}
      </header>
      {rows.length === 0 ? (
        <p className="desk-pet-overview-empty">
          {t('artoria.pet.overview.empty', 'Everyone is standing by. Shall I send someone out?')}
        </p>
      ) : (
        <div className="desk-pet-overview-body scrollbar-sleek">
          {bays.map((bay) => {
            const group = rows.filter((row) => row.bay === bay)
            return group.length === 0 ? null : (
              <section key={bay ?? 'none'} className="desk-pet-bay">
                <h3>{bayLabel(bay, t)}</h3>
                <ul>
                  {group.map((row) => (
                    <OverviewRow key={row.paneKey} row={row} onOpen={onOpenRow} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      {standby.length > 0 ? (
        <div className="desk-pet-standby">
          <span>{t('artoria.pet.state.standby', 'Standing by')}</span>
          <ul aria-label={standby.map((knight) => getAgentLabel(KNIGHT_AGENT[knight])).join(', ')}>
            {standby.map((knight) => (
              <li key={knight}>
                <AnimeMoodAvatar agent={KNIGHT_AGENT[knight]} size={22} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {docked ? null : (
        <footer className="desk-pet-overview-foot">
          <Button variant="ghost" size="sm" onClick={onDock}>
            <PanelLeft aria-hidden />
            {t('artoria.pet.overview.dock', 'Back to the sidebar')}
          </Button>
        </footer>
      )}
    </div>
  )
}
