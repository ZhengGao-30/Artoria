import './duty-desk.css'
import { FileDiff, FolderPlus, MessageSquarePlus } from 'lucide-react'
import { animeAssetUrl, animeBustIdFor } from '@/assets/anime/anime-assets'
import { animeBustVideoPosition, animeBustVideoUrl } from '@/assets/anime/anime-bust-videos'
import { DomeWindow } from '@/components/anime/DomeWindow'
import { astralAgentKey } from '@/components/anime/AnimeMoodAvatar'
import type { AnimeMascotMood } from '@/components/anime/use-anime-mascot-mood'
import { AstralStarIcon } from '@/components/native-chat/composer/controls/AstralStarIcon'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import { useDutyDeskAgent, useDutyDeskChanges } from './use-duty-desk-agent'
import { DutyDeskLiveCrew } from './DutyDeskLiveCrew'
import { DutyDeskModeFormation } from './DutyDeskModeFormation'
import {
  formatLiveCrewModelBadge,
  resolveActiveDutyDeskMode,
  resolveLiveCrewRawModel
} from './duty-desk-model-label'

function deskMood(entry: AgentStatusEntry): AnimeMascotMood {
  return entry.state === 'working'
    ? 'working'
    : entry.state === 'blocked' || entry.state === 'waiting'
      ? 'oops'
      : 'neutral'
}

function stateLabel(entry: AgentStatusEntry, t: Translate): string {
  switch (entry.state) {
    case 'working':
      return t('astralChat.desk.stateWorking', 'Working')
    case 'blocked':
    case 'waiting':
      return t('astralChat.desk.stateWaiting', 'Needs you')
    case 'done':
      return t('astralChat.desk.stateIdle', 'Standing by')
  }
}

/** 值班台 / Duty desk: the agent on duty in the active workspace in a dome window, what she is on
 *  this turn and the workspace's changed files. With no agent on duty it says so in one sentence
 *  and offers the conversation that would put one there; nothing is invented. */
export function DutyDeskPanel(): React.JSX.Element {
  const t = useTranslate()
  const entry = useDutyDeskAgent()
  const changes = useDutyDeskChanges()
  const openModal = useAppStore((s) => s.openModal)
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const activeRepoId = useAppStore((s) => s.activeRepoId)
  const settings = useAppStore((s) => s.settings)
  const hasProjects = useAppStore((s) => s.repos.length > 0)
  if (!entry) {
    return (
      <div className="duty-desk scrollbar-sleek">
        <div className="duty-desk-empty-state">
          <p className="duty-desk-empty">
            {t(
              'astralChat.desk.noKnight',
              'No agent is on duty here yet. Send one out and it reports in here.'
            )}
          </p>
          <button
            type="button"
            className="duty-desk-action"
            onClick={() =>
              hasProjects
                ? openModal('new-workspace-composer', {
                    telemetrySource: 'unknown',
                    ...(activeRepoId ? { initialRepoId: activeRepoId } : {})
                  })
                : openModal('add-repo')
            }
          >
            {hasProjects ? (
              <MessageSquarePlus className="size-3.5" aria-hidden />
            ) : (
              <FolderPlus className="size-3.5" aria-hidden />
            )}
            {hasProjects
              ? t('astralChat.landing.actionNewChat', 'Start a conversation')
              : t('auto.components.Landing.f9eaa9e12d', 'Add project')}
          </button>
        </div>
        <DutyDeskLiveCrew />
        <DutyDeskModeFormation />
        <DutyDeskChanges changes={changes} />
      </div>
    )
  }
  const agent = entry.agentType ?? null
  const activeMode = resolveActiveDutyDeskMode(settings, activeWorktreeId, activeRepoId)
  const rawModel = resolveLiveCrewRawModel(entry, activeMode)
  const prettyModel = formatLiveCrewModelBadge(rawModel)
  const domeModelText =
    prettyModel && rawModel && prettyModel !== rawModel
      ? `${prettyModel} · ${rawModel}`
      : (rawModel ?? t('astralChat.desk.modelUnknown', 'Model not reported'))
  return (
    <div className="duty-desk scrollbar-sleek" data-astral-agent={astralAgentKey(agent)}>
      <DomeWindow
        art={animeAssetUrl(animeBustIdFor(agent))}
        artVideo={animeBustVideoUrl(agent)}
        videoFit="cover"
        videoPosition={animeBustVideoPosition(agent)}
        interactive
        atmosphere
        agentKey={astralAgentKey(agent)}
        width={268}
        height={262}
        artWidth={380}
        artOffset={70}
        mood={deskMood(entry)}
        className="duty-desk-dome"
        plate={
          <>
            <span className="min-w-0">
              <b className="duty-desk-name">{formatAgentTypeLabel(agent)}</b>
              <small className="duty-desk-model" title={domeModelText}>
                {domeModelText}
              </small>
            </span>
            <span className="duty-desk-state" data-state={entry.state}>
              <i aria-hidden />
              {stateLabel(entry, t)}
            </span>
          </>
        }
      />

      <section className="duty-desk-section">
        <header>
          <h3 className="duty-desk-title">{t('astralChat.desk.turn', 'This turn')}</h3>
        </header>
        {entry.prompt ? (
          <>
            <p className="duty-desk-prompt">{entry.prompt}</p>
            {entry.state === 'working' && entry.toolName ? (
              <p className="duty-desk-tool">
                <AstralStarIcon className="size-3.5" />
                <span className="duty-desk-tool-name">{entry.toolName}</span>
                {entry.toolInput ? <span className="duty-desk-mono">{entry.toolInput}</span> : null}
              </p>
            ) : null}
          </>
        ) : (
          <p className="duty-desk-empty">
            {t('astralChat.desk.turnEmpty', 'She has not reported a task for this turn.')}
          </p>
        )}
      </section>

      <DutyDeskLiveCrew />

      <DutyDeskModeFormation />

      <DutyDeskChanges changes={changes} />
    </div>
  )
}

/** The workspace's uncommitted files, capped at twelve rows. */
function DutyDeskChanges({
  changes
}: {
  changes: ReturnType<typeof useDutyDeskChanges>
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <section className="duty-desk-section">
      <header>
        <h3 className="duty-desk-title">{t('astralChat.desk.changes', 'Changed files')}</h3>
        <span className="duty-desk-count">{changes.length}</span>
      </header>
      {changes.length === 0 ? (
        <p className="duty-desk-empty">
          {t('astralChat.desk.changesEmpty', 'No uncommitted changes in this workspace.')}
        </p>
      ) : (
        <ul className="duty-desk-files">
          {changes.slice(0, 12).map((change) => (
            <li key={change.path} title={change.path}>
              <FileDiff className="size-3.5 shrink-0" aria-hidden />
              <span className="duty-desk-mono">{change.path}</span>
              <em>
                {change.added !== undefined ? `+${change.added}` : ''}
                {change.removed !== undefined ? <u>-{change.removed}</u> : null}
              </em>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
