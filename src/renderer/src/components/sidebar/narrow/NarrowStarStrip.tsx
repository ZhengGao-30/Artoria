import './narrow-strip.css'
import { useMemo, useSyncExternalStore } from 'react'
import type React from 'react'
import { FlaskConical, Hammer, PanelLeftOpen, Sparkles } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { cn } from '@/lib/class-names'
import { ArtStarGlyph } from '@/app-shell/chrome/ArtStarGlyph'
import { setActiveAgentMode } from '@/app-shell/chrome/SkyBarBaySwitch'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import { isTuiAgentEnabled } from '../../../../../shared/agent-launch/catalog/tui-agent-selection'
import { getLiveAgentStatusByWorktreeId } from '@/lib/workspace/activity/worktree-activity-state'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../shared/agent-modes/agent-mode-ids'
import {
  useActiveBay,
  useActiveCustomMode
} from '../worktree-list/listing/use-agent-mode-sidebar-catalog'
import { otherBay } from '../bay/bay-filter'
import { useSidebarTrails } from './sidebar-trail-rows'
import { KNIGHTS, KNIGHT_AGENT } from '../crew/crew-status'

const NARROW_QUERY = '(max-width: 899px)'

function subscribeNarrow(listener: () => void): () => void {
  const query = window.matchMedia(NARROW_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** Below 900px the star map folds to a 56px strip of trail nodes and knights. */
export function useNarrowStarmap(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false
  )
}

type NodeState = 'working' | 'attention' | 'done' | 'idle'

// One primitive per change: `id=state` pairs, so live status writes elsewhere do not re-render the strip.
function selectNodeStates(state: ReturnType<typeof useAppStore.getState>): string {
  const live = getLiveAgentStatusByWorktreeId(
    state.agentStatusByPaneKey,
    state.tabsByWorktree,
    Date.now()
  )
  return Array.from(live, ([id, status]) => `${id}=${status}`).join('\n')
}

/** Every icon in the strip names itself on hover, since the strip has no labels. */
function StripTip({
  label,
  children
}: {
  label: string
  children: React.ReactElement
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function NarrowStarStrip({ onExpand }: { onExpand: () => void }): React.JSX.Element {
  const t = useTranslate()
  const bay = useActiveBay()
  const activeId = useAppStore((s) => s.activeWorktreeId)
  const activeHostId = useAppStore((s) => s.activeWorkspaceExecutionHostId)
  const liveKey = useAppStore(selectNodeStates)
  // The full sidebar's own rows: its bay filter, host scope, hidden projects, bots and sort all apply.
  const sidebarTrails = useSidebarTrails()
  const disabledAgents = useAppStore((s) => s.settings?.disabledTuiAgents)
  const trails = useMemo(() => {
    const live = new Map(
      (liveKey ? liveKey.split('\n') : []).map((pair) => {
        const at = pair.lastIndexOf('=')
        return [pair.slice(0, at), pair.slice(at + 1)] as const
      })
    )
    return sidebarTrails.map((trail) => {
      const status = live.get(trail.workspaceId)
      const node: NodeState =
        status === 'permission' ? 'attention' : status ? 'working' : trail.unread ? 'done' : 'idle'
      return { ...trail, node }
    })
  }, [sidebarTrails, liveKey])
  const customMode = useActiveCustomMode()
  const preferCjk = useIntlLocale().startsWith('zh')
  // A custom team switches back to 科研, so the strip never strands its projects.
  const switchTo = bay ? otherBay(bay) : RESEARCH_MODE_ID
  const isCurrent = (trail: (typeof trails)[number]): boolean =>
    trail.workspaceId === activeId && (!activeHostId || activeHostId === trail.executionHostId)
  const BayIcon = customMode ? Sparkles : bay === ENGINEERING_MODE_ID ? Hammer : FlaskConical
  const bayLabel = customMode
    ? t('artoria.customBay.narrow.switch', '{{name}} · switch to Research', {
        name: splitBilingualLabel(customMode.name, preferCjk).primary
      })
    : t('artoria.r4c2.narrow.switchBay', 'Switch bay')
  return (
    <nav className="sky-node-strip" aria-label={t('artoria.wp2.starmap.label', 'Star map')}>
      {bay || customMode ? (
        <StripTip label={bayLabel}>
          <button
            type="button"
            // The current bay: its icon with the left selection line, no tile.
            className="art-sel-line sky-node-strip-bay"
            data-sel-edge="left"
            aria-label={bayLabel}
            onClick={() => setActiveAgentMode(switchTo)}
          >
            <BayIcon size={16} strokeWidth={1.7} aria-hidden />
          </button>
        </StripTip>
      ) : null}
      <ol className="sky-node-strip-trails scrollbar-none">
        {trails.map((trail) => (
          <li key={trail.key}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className={cn('sky-node-strip-trail', isCurrent(trail) && 'art-sel-line')}
                  data-sel-edge="left"
                  aria-label={trail.name}
                  aria-current={isCurrent(trail) ? 'page' : undefined}
                  onClick={() =>
                    activateAndRevealWorkspace(trail.workspaceId, {
                      executionHostId: trail.executionHostId
                    })
                  }
                >
                  <span className="art-node" data-state={trail.node} aria-hidden>
                    {trail.node === 'working' ? <ArtStarGlyph size={15} /> : null}
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>
                {trail.name}
              </TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ol>
      <StripTip label={t('artoria.r4c2.narrow.expand', 'Show the full star map')}>
        <button
          type="button"
          className="sky-node-strip-expand"
          aria-label={t('artoria.r4c2.narrow.expand', 'Show the full star map')}
          onClick={onExpand}
        >
          <PanelLeftOpen size={16} strokeWidth={1.7} />
        </button>
      </StripTip>
      <div className="sky-node-strip-crew">
        {KNIGHTS.map((knight) => (
          <StripTip key={knight} label={getAgentLabel(KNIGHT_AGENT[knight])}>
            <span
              data-agent={knight}
              data-off={isTuiAgentEnabled(KNIGHT_AGENT[knight], disabledAgents) ? undefined : ''}
            >
              <AgentIcon agent={KNIGHT_AGENT[knight]} size={22} />
            </span>
          </StripTip>
        ))}
      </div>
    </nav>
  )
}
