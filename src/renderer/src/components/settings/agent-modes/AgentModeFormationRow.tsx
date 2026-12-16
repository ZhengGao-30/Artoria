import type React from 'react'
import { ChevronRight, GripVertical, Lock, PenLine } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { getIntlLocale } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentModeRouteRule } from '../../../../../shared/agent-modes/agent-mode-types'
import { AgentModeEffortMeter } from './agent-mode-effort-meter'
import { agentModeKnight, AgentModeKnightAvatar, splitBilingualLabel } from './agent-mode-knights'
import { agentModePermissionLabel, agentModePermissionShortLabel } from './agent-mode-labels'
import { AgentModeRouteCard } from './AgentModeRouteCard'

type AgentModeFormationRowProps = {
  route: AgentModeRouteRule
  index: number
  total: number
  expanded: boolean
  onToggleExpanded: () => void
  onChange: (next: AgentModeRouteRule) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
  /** Drag by the grip: start, hover over another row, drop. */
  onDragStart: () => void
  onDragOverRow: () => void
  onDrop: () => void
}

/** One scene → knight rule; clicking the row (or Enter/Space) opens its fields in place. */
export function AgentModeFormationRow({
  route,
  index,
  total,
  expanded,
  onToggleExpanded,
  onChange,
  onMove,
  onDelete,
  onDragStart,
  onDragOverRow,
  onDrop
}: AgentModeFormationRowProps): React.JSX.Element {
  const t = useTranslate()
  const knight = agentModeKnight(route.endpoint.agent)
  const label = splitBilingualLabel(route.label, getIntlLocale().startsWith('zh'))
  const writable = route.permissionScope !== 'read-only'
  const editorId = `art-route-editor-${route.id}`
  return (
    <div
      data-art-formation-item=""
      data-expanded={expanded ? '' : undefined}
      data-enabled={route.enabled ? '' : undefined}
      onDragOver={(event) => {
        event.preventDefault()
        onDragOverRow()
      }}
      onDrop={(event) => {
        event.preventDefault()
        onDrop()
      }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-controls={editorId}
        data-art-formation-row=""
        onClick={onToggleExpanded}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) {
            return
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onToggleExpanded()
          }
        }}
      >
        <span
          aria-hidden
          draggable
          data-art-formation-grip=""
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move'
            onDragStart()
          }}
          onClick={(event) => event.stopPropagation()}
        >
          <GripVertical className="size-3.5" />
        </span>
        {/* The switch is its own control; a click on it must not also expand the row. */}
        <span
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Switch
            checked={route.enabled}
            onCheckedChange={(enabled) => onChange({ ...route, enabled })}
            aria-label={t('settings.agentModes.route.toggleAria', 'Toggle {{label}}', {
              label: route.label
            })}
          />
        </span>
        <span data-art-formation-scene="" title={route.label}>
          {label.primary}
          {label.secondary ? <small>{label.secondary}</small> : null}
        </span>
        <span data-art-formation-knight="" data-agent={knight.tone}>
          <AgentModeKnightAvatar agent={route.endpoint.agent} size={26} />
          <span className="min-w-0 truncate">{knight.name}</span>
        </span>
        <span data-art-formation-model="" title={route.endpoint.model || undefined}>
          {route.endpoint.model || t('settings.agentModes.effort.default', 'Default')}
        </span>
        <span className="flex items-center gap-1">
          <AgentModeEffortMeter effort={route.endpoint.effort} />
          {route.endpoint.ultracode !== false ? (
            <span className="rounded bg-primary/15 px-1 py-0.5 text-[10px] font-semibold text-primary">
              Ultra
            </span>
          ) : null}
        </span>
        <span
          data-art-permission={writable ? 'write' : 'read'}
          title={agentModePermissionLabel(route.permissionScope, t)}
        >
          {writable ? <PenLine className="size-3.5" /> : <Lock className="size-3.5" />}
          <span className="min-w-0 truncate">
            {agentModePermissionShortLabel(route.permissionScope, t)}
          </span>
        </span>
        <ChevronRight aria-hidden data-art-formation-chevron="" className="size-3.5" />
      </div>
      {expanded ? (
        <div id={editorId}>
          <AgentModeRouteCard
            route={route}
            index={index}
            total={total}
            onChange={onChange}
            onMove={onMove}
            onDelete={onDelete}
          />
        </div>
      ) : null}
    </div>
  )
}
