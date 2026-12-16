import { useLayoutEffect, useRef, useState } from 'react'
import type React from 'react'
import {
  Blocks,
  BookOpen,
  CalendarClock,
  ListChecks,
  MessageSquare,
  MoreHorizontal,
  Smartphone,
  Layers
} from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  APP_RAIL_DESTINATION_IDS,
  activateRailDestination,
  selectCurrentRailDestination,
  selectShownRailDestinationsKey,
  setRailDestinationShown,
  shownRailDestinationsFromKey,
  type AppRailDestinationId
} from '@/components/app-rail/app-rail-destinations'
import { navigateFromRail, returnToTerminalView } from '@/components/app-rail/app-rail-navigation'
import { nextAppRailFocusIndex } from '@/components/app-rail/app-rail-roving-focus'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { isUpstreamCloudEnabled } from '../../../../shared/brand/brand-config'
import { usePluginsAttentionCount } from './use-sky-nav-counts'

type NavId = 'chat' | AppRailDestinationId

const ICON: Record<NavId, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  chat: MessageSquare,
  tasks: ListChecks,
  automations: CalendarClock,
  artifacts: Layers,
  skills: BookOpen,
  plugins: Blocks,
  mobile: Smartphone
}

/** Counts are rose badges, shown only where a real count exists. */
function NavCount({ count }: { count: number }): React.JSX.Element | null {
  return count > 0 ? <em className="sky-nav-badge">{count > 99 ? '99+' : count}</em> : null
}

// A nav item with its gap, a count badge with its gap, and the 更多 slot; the track fits whole items only.
const ITEM_PX = 92
const BADGE_PX = 28
const MORE_PX = 48

/** How many leading items fit; when not all do, the 更多 slot takes its room first. */
function fittingItems(widths: readonly number[], room: number, moreWidth: number): number {
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (total <= room) {
    return widths.length
  }
  let used = moreWidth
  let count = 0
  for (const width of widths) {
    if (used + width > room) {
      break
    }
    used += width
    count += 1
  }
  return Math.max(1, count)
}

function useNavLabel(): (id: NavId) => string {
  const t = useTranslate()
  return (id) => {
    switch (id) {
      case 'chat':
        return t('artoria.wp2.nav.chat', 'Chat')
      case 'tasks':
        return t('auto.components.sidebar.SidebarNav.fee535205b', 'Tasks')
      case 'automations':
        return t('auto.components.sidebar.SidebarNav.f323383e9a', 'Automations')
      case 'artifacts':
        return t('artoria.wp2.nav.artifacts', 'Artifacts')
      case 'skills':
        return t('auto.components.sidebar.SidebarNav.skills', 'Skills')
      case 'plugins':
        return t('auto.components.settings.PluginsSettingsSection.title', 'Plugins')
      case 'mobile':
        return t('auto.components.sidebar.SidebarNav.1b5c41caee', 'Orca Mobile')
    }
  }
}

function openNavItem(id: NavId): void {
  if (id !== 'chat') {
    activateRailDestination(id)
    return
  }
  navigateFromRail(() => returnToTerminalView(useAppStore))
}

/**
 * 星座导航: 对话 plus the rail destinations each "Show … button" setting allows, on one tab stop with roving arrow
 * keys. Items that do not fit fold into 更多, which also lists every destination as a show/hide switch, so a
 * destination hidden from the bar can always be brought back here.
 */
export function SkyBarNav(): React.JSX.Element {
  const t = useTranslate()
  const label = useNavLabel()
  const shownKey = useAppStore(selectShownRailDestinationsKey)
  const currentDestination = useAppStore(selectCurrentRailDestination)
  const chatActive = useAppStore((s) => s.activeView === 'terminal')
  const shown = shownRailDestinationsFromKey(shownKey)
  const items: NavId[] = ['chat', ...shown]
  const pluginsCount = usePluginsAttentionCount()
  const countOf = (id: NavId): number => (id === 'plugins' ? pluginsCount : 0)
  const current: NavId | null = chatActive ? 'chat' : currentDestination

  const widthsKey = items.map((id) => ITEM_PX + (countOf(id) > 0 ? BADGE_PX : 0)).join(',')
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [capacity, setCapacity] = useState(items.length)
  useLayoutEffect(() => {
    const host = trackRef.current?.parentElement
    if (!host) {
      return
    }
    const widths = widthsKey.split(',').map(Number)
    // A folded count rides on 更多, so reserve its badge whenever any item has one.
    const moreWidth = MORE_PX + (widths.some((width) => width > ITEM_PX) ? BADGE_PX : 0)
    const measure = (): void => setCapacity(fittingItems(widths, host.clientWidth, moreWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    return () => observer.disconnect()
  }, [widthsKey])

  // The current item never folds away: it takes the last visible slot when it would.
  let visible = items.slice(0, capacity)
  if (current && !visible.includes(current) && capacity > 0) {
    visible = [...visible.slice(0, Math.max(0, capacity - 1)), current]
  }
  const folded = items.filter((id) => !visible.includes(id))
  // A count folded into 更多 rides on its trigger, so narrow windows still show it.
  const foldedCount = folded.reduce((sum, id) => sum + countOf(id), 0)
  const moreLabel =
    foldedCount > 0
      ? t('artoria.r5d.nav.moreWithCount', 'More · {{count}} need you', { count: foldedCount })
      : t('artoria.wp2.nav.more', 'More')

  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const tabStop = focusIndex ?? Math.max(0, current ? visible.indexOf(current) : 0)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const index = itemRefs.current.indexOf(event.target as HTMLButtonElement)
    if (index === -1) {
      return
    }
    const key =
      event.key === 'ArrowRight' ? 'ArrowDown' : event.key === 'ArrowLeft' ? 'ArrowUp' : event.key
    const next = nextAppRailFocusIndex(key, index, visible.length)
    if (next === null) {
      return
    }
    event.preventDefault()
    setFocusIndex(next)
    itemRefs.current[next]?.focus()
  }

  const shownSet = new Set<AppRailDestinationId>(shown)
  const customizable = APP_RAIL_DESTINATION_IDS.filter(
    (id) =>
      (id !== 'plugins' || !isWebClientLocation()) &&
      (id !== 'artifacts' || isUpstreamCloudEnabled())
  )

  return (
    <nav className="sky-nav" aria-label={t('artoria.wp2.nav.label', 'Navigation')}>
      <div
        ref={trackRef}
        className="sky-nav-track"
        role="toolbar"
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
        onBlur={() => setFocusIndex(null)}
        data-sky-no-drag=""
      >
        {visible.map((id, index) => {
          const Icon = ICON[id]
          const active = id === current
          return (
            <button
              key={id}
              ref={(node) => {
                itemRefs.current[index] = node
              }}
              type="button"
              // The one selection mark: a 2px line under the label.
              className={cn('sky-nav-item', active && 'art-sel-line')}
              data-sky-nav={id}
              aria-current={active ? 'page' : undefined}
              tabIndex={index === tabStop ? 0 : -1}
              onClick={() => openNavItem(id)}
            >
              <Icon size={16} strokeWidth={1.7} aria-hidden />
              <span>{label(id)}</span>
              <NavCount count={countOf(id)} />
            </button>
          )
        })}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="sky-nav-item"
              aria-label={moreLabel}
              title={moreLabel}
              tabIndex={-1}
            >
              <MoreHorizontal size={16} strokeWidth={1.7} aria-hidden />
              <NavCount count={foldedCount} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-56">
            {folded.map((id) => {
              const Icon = ICON[id]
              return (
                <DropdownMenuItem key={id} onSelect={() => openNavItem(id)}>
                  <Icon size={14} strokeWidth={1.7} />
                  {label(id)}
                  <NavCount count={countOf(id)} />
                </DropdownMenuItem>
              )
            })}
            {folded.length > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuLabel>
              {t('artoria.wp2.nav.customize', 'Show in the sky bar')}
            </DropdownMenuLabel>
            {customizable.map((id) => (
              <DropdownMenuCheckboxItem
                key={id}
                checked={shownSet.has(id)}
                onCheckedChange={(checked) => setRailDestinationShown(id, checked === true)}
                onSelect={(event) => event.preventDefault()}
              >
                {label(id)}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  )
}
