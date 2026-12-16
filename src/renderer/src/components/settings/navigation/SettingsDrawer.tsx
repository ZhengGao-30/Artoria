import type React from 'react'
import { ChevronRight } from 'lucide-react'
import type {
  SettingsNavGroup,
  SettingsNavSection
} from '@/components/settings/navigation/settings-navigation-types'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../ui/collapsible'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { BotAvatar } from '../../bots/BotAvatar'
import { WorkspaceCleanupNavProgress } from '../../workspace-cleanup/removal/run/WorkspaceCleanupNavProgress'

type DrawerTintStyle = React.CSSProperties & Record<'--art-drawer-tint', string>

export function settingsDrawerTintStyle(tint: string): DrawerTintStyle {
  return { '--art-drawer-tint': tint }
}

export type SettingsTrailPosition = 'first' | 'middle' | 'last' | 'only'

export function getSettingsTrailPosition(index: number, count: number): SettingsTrailPosition {
  if (count <= 1) {
    return 'only'
  }
  return index === 0 ? 'first' : index === count - 1 ? 'last' : 'middle'
}

/** The tinted icon tile of a drawer header and of the narrow strip. */
export function SettingsDrawerTile({
  group,
  className
}: {
  group: Pick<SettingsNavGroup, 'icon' | 'tint'>
  className?: string
}): React.JSX.Element {
  const Icon = group.icon
  return (
    <span
      aria-hidden
      data-art-drawer-tile=""
      style={settingsDrawerTintStyle(group.tint)}
      className={className}
    >
      <Icon className="size-3.5" strokeWidth={1.75} />
    </span>
  )
}

type SettingsDrawerPageRowProps = {
  section: Pick<SettingsNavSection, 'id' | 'title' | 'badge' | 'bot'>
  active: boolean
  trail: SettingsTrailPosition
  /** Bot pages sit one level in under their drawer's Bots row. */
  nested?: boolean
  statusLabel?: string
  onSelect: () => void
  onPreload?: () => void
}

export function SettingsDrawerPageRow({
  section,
  active,
  trail,
  nested = false,
  statusLabel,
  onSelect,
  onPreload
}: SettingsDrawerPageRowProps): React.JSX.Element {
  return (
    <li className="art-trail-row" data-trail={trail} data-nested={nested ? '' : undefined}>
      <button
        type="button"
        data-settings-nav-item=""
        aria-current={active ? 'page' : undefined}
        data-current={active ? 'true' : undefined}
        onPointerEnter={onPreload}
        onFocus={onPreload}
        onClick={onSelect}
        className={cn('art-settings-page-row', active && 'art-selected')}
      >
        {section.bot ? (
          <BotAvatar bot={section.bot} className="size-[15px] rounded-full text-3xs" />
        ) : (
          <span className="art-node" data-state="idle" />
        )}
        <span className="min-w-0 truncate">{section.title}</span>
        {section.id === 'workspace-cleanup' ? <WorkspaceCleanupNavProgress /> : null}
        {statusLabel ? (
          <span data-art-nav-status="">{statusLabel}</span>
        ) : section.badge ? (
          <span data-art-nav-badge="">{section.badge}</span>
        ) : null}
      </button>
    </li>
  )
}

type SettingsDrawerProps = {
  group: Pick<SettingsNavGroup, 'id' | 'title' | 'icon' | 'tint'> & { sections: readonly unknown[] }
  open: boolean
  /** The drawer holds the current page, so its header reads as current even while closed. */
  current: boolean
  onToggle: () => void
  children: React.ReactNode
}

export function SettingsDrawer({
  group,
  open,
  current,
  onToggle,
  children
}: SettingsDrawerProps): React.JSX.Element {
  const t = useTranslate()
  return (
    <Collapsible
      open={open}
      onOpenChange={onToggle}
      data-art-drawer={group.id}
      data-open={open ? '' : undefined}
      style={settingsDrawerTintStyle(group.tint)}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          data-settings-nav-item=""
          data-current-drawer={current ? '' : undefined}
          className="art-settings-drawer-head"
          aria-label={t('artoria.wp4.drawer.aria', '{{name}}, {{count}} pages', {
            name: group.title,
            count: group.sections.length
          })}
        >
          <SettingsDrawerTile group={group} className="art-settings-drawer-tile" />
          <span className="min-w-0 flex-1 truncate">{group.title}</span>
          <em aria-hidden>{group.sections.length}</em>
          <ChevronRight aria-hidden className="art-settings-drawer-chevron size-3.5" />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="art-settings-page-list">{children}</ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
