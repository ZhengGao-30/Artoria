import type React from 'react'
import { useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentModeRouteRule } from '../../../../../shared/agent-modes/agent-mode-types'
import { AgentModeFormationRow } from './AgentModeFormationRow'

/** Moves one rule to another slot; the rest keep their order. */
export function moveAgentModeRoute(
  routes: readonly AgentModeRouteRule[],
  from: number,
  to: number
): AgentModeRouteRule[] {
  if (from === to || from < 0 || to < 0 || from >= routes.length || to >= routes.length) {
    return [...routes]
  }
  const next = [...routes]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

/** 圆桌编队: scene → knight rules, matched top to bottom; one row open at a time. */
export function AgentModeFormationTable({
  routes,
  onUpdateRoutes
}: {
  routes: readonly AgentModeRouteRule[]
  onUpdateRoutes: (routes: AgentModeRouteRule[]) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [expandedId, setExpandedId] = useState<string | null>(routes[0]?.id ?? null)
  const dragFrom = useRef<number | null>(null)
  const dragTo = useRef<number | null>(null)

  if (routes.length === 0) {
    return (
      <div data-art-formation="" data-empty="">
        {t(
          'settings.agentModes.routes.empty',
          'No routing rules yet. Add a rule to delegate specialized work from your Front-Desk agent.'
        )}
      </div>
    )
  }

  return (
    <div>
      <div aria-hidden data-art-formation-head="">
        <span />
        <span />
        <span>{t('artoria.wp4.formation.scene', 'Scene')}</span>
        <span>{t('artoria.wp4.formation.knight', 'Agent')}</span>
        <span>{t('artoria.wp4.formation.model', 'Model')}</span>
        <span>{t('artoria.wp4.formation.effort', 'Thinking')}</span>
        <span>{t('artoria.wp4.formation.permission', 'Access')}</span>
        <span />
      </div>
      <div data-art-formation="">
        {routes.map((route, index) => (
          <AgentModeFormationRow
            key={route.id}
            route={route}
            index={index}
            total={routes.length}
            expanded={expandedId === route.id}
            onToggleExpanded={() =>
              setExpandedId((current) => (current === route.id ? null : route.id))
            }
            onChange={(updated) =>
              onUpdateRoutes(routes.map((entry, idx) => (idx === index ? updated : entry)))
            }
            onMove={(direction) =>
              onUpdateRoutes(moveAgentModeRoute(routes, index, index + direction))
            }
            onDelete={() => onUpdateRoutes(routes.filter((_, idx) => idx !== index))}
            onDragStart={() => {
              dragFrom.current = index
              dragTo.current = index
            }}
            onDragOverRow={() => {
              dragTo.current = index
            }}
            onDrop={() => {
              const from = dragFrom.current
              dragFrom.current = null
              if (from !== null && dragTo.current !== null && from !== dragTo.current) {
                onUpdateRoutes(moveAgentModeRoute(routes, from, dragTo.current))
              }
            }}
          />
        ))}
      </div>
    </div>
  )
}
