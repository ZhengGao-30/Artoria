import { ChevronRight, FlaskConical, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { AstralStarIcon } from '@/components/native-chat/composer/controls/AstralStarIcon'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiShortTimeAgo } from '@/i18n/short-time-ago'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../shared/agent-modes/agent-mode-ids'
import type { Worktree } from '../../../../../shared/worktree/types'

type Bay = typeof RESEARCH_MODE_ID | typeof ENGINEERING_MODE_ID

/** The project bound to each bay that saw work last, and each bay's project count. */
export function useLandingBays(): Record<Bay, { projects: number; latestRepoId: string | null }> {
  const bindings = useAppStore((s) => s.settings?.agentModeProjectBindings)
  const worktreesByRepo = useAppStore((s) => s.worktreesByRepo)
  return useMemo(() => {
    const result = {
      [RESEARCH_MODE_ID]: { projects: 0, latestRepoId: null as string | null, at: -1 },
      [ENGINEERING_MODE_ID]: { projects: 0, latestRepoId: null as string | null, at: -1 }
    }
    for (const [repoId, modeId] of Object.entries(bindings ?? {})) {
      if (modeId !== RESEARCH_MODE_ID && modeId !== ENGINEERING_MODE_ID) {
        continue
      }
      const bay = result[modeId]
      bay.projects += 1
      const at = Math.max(-1, ...(worktreesByRepo[repoId] ?? []).map((w) => w.lastActivityAt))
      if (at > bay.at) {
        bay.at = at
        bay.latestRepoId = repoId
      }
    }
    return result
  }, [bindings, worktreesByRepo])
}

/** The two bays as flat tiles: gem, name, project count and one text action; the current one carries
 *  the accent selection line. Neutral otherwise: the gem and the name say which bay it is. */
export function LandingBayPortals({
  currentBay,
  onOpenBay
}: {
  currentBay: Bay | null
  onOpenBay: (bay: Bay) => void
}): React.JSX.Element {
  const t = useTranslate()
  const bays = useLandingBays()
  const cards: { bay: Bay; title: string; blurb: string }[] = [
    {
      bay: RESEARCH_MODE_ID,
      title: t('astralChat.landing.researchLabel', 'Research bay'),
      blurb: t('astralChat.landing.researchBlurb', 'Survey · experiment · write')
    },
    {
      bay: ENGINEERING_MODE_ID,
      title: t('astralChat.landing.engineeringLabel', 'Engineering bay'),
      blurb: t('astralChat.landing.engineeringBlurb', 'Build · debug · ship')
    }
  ]
  return (
    <div className="landing-rise mt-6 grid grid-cols-2 gap-2" style={{ animationDelay: '210ms' }}>
      {cards.map(({ bay, title, blurb }) => {
        const Icon = bay === RESEARCH_MODE_ID ? FlaskConical : Wrench
        const current = currentBay === bay
        return (
          <button
            key={bay}
            type="button"
            className={cn('landing-bay', current && 'art-sel-line')}
            data-sel-edge={current ? 'left' : undefined}
            data-landing-bay={bay}
            data-current={current ? '' : undefined}
            aria-current={current || undefined}
            onClick={() => onOpenBay(bay)}
          >
            <span className="landing-bay-head">
              <span className="art-gem landing-bay-gem" aria-hidden>
                <Icon size={12} strokeWidth={2} />
              </span>
              <b>{title}</b>
            </span>
            <span className="landing-bay-blurb">{blurb}</span>
            <span className="landing-bay-foot">
              <span className="tabular-nums">
                {t('astralChat.landing.bayProjects', 'Projects: {{count}}', {
                  count: bays[bay].projects
                })}
              </span>
              <em>
                {bays[bay].latestRepoId
                  ? t('astralChat.landing.bayEnter', 'Open this bay')
                  : t('astralChat.landing.bayEmpty', 'Add a project here')}
                <ChevronRight className="size-3" />
              </em>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** The three most recent workspaces ("star trails"), with honest empty copy. */
export function LandingRecentTrails({
  onOpen
}: {
  onOpen: (worktree: Worktree) => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const repos = useAppStore((s) => s.repos)
  const worktreesByRepo = useAppStore((s) => s.worktreesByRepo)
  const working = useAppStore(
    useShallow((s) =>
      Array.from(s.agentStatusByPaneKey?.values() ?? [])
        .filter((entry) => entry.state === 'working' && entry.worktreeId)
        .map((entry) => entry.worktreeId ?? '')
    )
  )
  const recent = useMemo(
    () =>
      Object.values(worktreesByRepo)
        .flat()
        .filter((w) => !w.isArchived)
        .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
        .slice(0, 3),
    [worktreesByRepo]
  )
  const repoName = (id: string): string => repos.find((r) => r.id === id)?.displayName ?? ''
  const [now] = useState(() => Date.now())
  return (
    <div className="landing-rise mt-6" style={{ animationDelay: '280ms' }}>
      <h2 className="landing-section-title">
        {t('astralChat.landing.recent', 'Recent star trails')}
      </h2>
      {recent.length === 0 ? (
        <p className="landing-trail-empty">
          {t('astralChat.landing.recentEmpty', 'No trails yet. Start a conversation to draw one.')}
        </p>
      ) : (
        recent.map((worktree) => {
          const busy = working.includes(worktree.id)
          return (
            <button
              key={worktree.id}
              type="button"
              className="landing-trail"
              onClick={() => onOpen(worktree)}
            >
              <span className={cn('landing-trail-node', busy && 'is-busy')} aria-hidden>
                {busy ? <AstralStarIcon className="size-3.5" /> : null}
              </span>
              <b>{worktree.displayName}</b>
              <span className="landing-trail-repo">{repoName(worktree.repoId)}</span>
              <span className="landing-trail-time">
                {busy
                  ? t('astralChat.landing.trailWorking', 'Working')
                  : worktree.lastActivityAt > 0
                    ? formatUiShortTimeAgo(worktree.lastActivityAt, locale, now)
                    : ''}
              </span>
            </button>
          )
        })
      )}
    </div>
  )
}
