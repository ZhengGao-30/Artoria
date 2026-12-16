import React from 'react'
import { EyeOff } from 'lucide-react'
import { ContextMenuContent, ContextMenuItem } from '@/components/ui/context-menu'
import { useTranslate } from '@/i18n/use-translate'
import { motion } from 'motion/react'
import { cn } from '@/lib/class-names'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { AnimeNavIcon } from '@/components/shell-icons/AnimeNavIcon'
import type { AnimeIconName } from '@/assets/anime/icons/anime-icons'

// Why opacity, not an alpha color: per-stroke alpha brightens where strokes overlap; forced colors keep opacity.
export const SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME =
  'text-worktree-sidebar-foreground opacity-60 forced-colors:opacity-100'

export const SIDEBAR_NAV_ICON_CLASS_NAME = 'size-[18px] shrink-0'
export const SIDEBAR_NAV_ICON_STROKE_WIDTH = 1.5

/** Antigravity-style nav row: plain icon + label, a subtle hover fill, a filled pill when current. */
export function sidebarNavRowClassName(active: boolean, hoverViaGroup = false): string {
  return cn(
    'flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors duration-[120ms] ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring/80',
    // In-flow labels sit on z-1 and every pill on z-0 in the list's shared stacking context, so a pill in flight
    // passes under the rows it crosses; absolutely positioned children keep their own position and layer.
    'relative [&>*:not([data-selection-pill]):not(.absolute):not(.fixed)]:relative [&>*:not([data-selection-pill]):not(.absolute):not(.fixed)]:z-[1]',
    active
      ? 'text-worktree-sidebar-accent-foreground'
      : cn(
          'text-worktree-sidebar-foreground/85',
          hoverViaGroup ? 'group-hover:bg-hover-fill' : 'hover:bg-hover-fill'
        )
  )
}

/** A nav row's icon: the anime icon, or the muted lucide glyph with Anime decorations off. */
export function SidebarNavIcon({
  name,
  fallback,
  active
}: {
  name: AnimeIconName
  fallback: React.ComponentProps<typeof AnimeNavIcon>['fallback']
  active: boolean
}): React.JSX.Element {
  return (
    <AnimeNavIcon
      name={name}
      fallback={fallback}
      className={cn(SIDEBAR_NAV_ICON_CLASS_NAME, 'sidebar-nav-anime-icon')}
      fallbackClassName={active ? undefined : SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME}
      strokeWidth={SIDEBAR_NAV_ICON_STROKE_WIDTH}
    />
  )
}

/** Shared-layout id: the nav rows' one selection pill slides between them. */
export const SIDEBAR_NAV_PILL_ID = 'sidebar-nav-pill'

/**
 * The selected row's filled pill. With motion on, one pill per layout id slides from the old row to the new one on
 * a critically damped spring; off, it is a static fill.
 */
// Memoized, with a stable layoutDependency: motion re-measures a layout element on every render otherwise, and the
// pill's rows re-render often (agent status, timers) while the pill itself only moves when the selection does.
export const SidebarSelectionPill = React.memo(function SidebarSelectionPill({
  layoutId = SIDEBAR_NAV_PILL_ID,
  className,
  translucentInFlight = false
}: {
  layoutId?: string
  className?: string
  /** For lists whose rows each own a stacking context (virtualized rows): the pill can't pass under their text, so
   *  it thins out while it travels instead of hiding them. */
  translucentInFlight?: boolean
}): React.JSX.Element {
  const level = useAnimeMotion()
  const [inFlight, setInFlight] = React.useState(false)
  const classes = cn(
    'pointer-events-none absolute inset-0 z-0 rounded-lg bg-sidebar-selected',
    className
  )
  if (level === 'off') {
    return <span aria-hidden data-selection-pill="" className={classes} />
  }
  return (
    <motion.span
      aria-hidden
      data-selection-pill=""
      layoutId={layoutId}
      layoutDependency={layoutId}
      className={classes}
      style={translucentInFlight && inFlight ? { opacity: 0.4 } : undefined}
      onLayoutAnimationStart={translucentInFlight ? () => setInFlight(true) : undefined}
      onLayoutAnimationComplete={translucentInFlight ? () => setInFlight(false) : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
    />
  )
})

export function HideSidebarMenu({ onHide }: { onHide: () => void }): React.JSX.Element {
  const t = useTranslate()
  return (
    <ContextMenuContent>
      <ContextMenuItem onSelect={onHide}>
        <EyeOff className="size-3.5" />
        {t('auto.components.sidebar.SidebarNav.d599269755', 'Hide from sidebar')}
      </ContextMenuItem>
    </ContextMenuContent>
  )
}
