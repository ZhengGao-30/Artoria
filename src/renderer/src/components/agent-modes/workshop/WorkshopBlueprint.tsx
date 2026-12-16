import type React from 'react'
import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import {
  AgentModeKnightAvatar,
  splitBilingualLabel
} from '@/components/settings/agent-modes/agent-mode-knights'
import { agentModePermissionShortLabel } from '@/components/settings/agent-modes/agent-mode-labels'
import type { AgentModeRouteDiff } from '../../../../../shared/agent-modes/agent-mode-architect-types'
import type {
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'
import type { WorkshopLastDiff } from './use-workshop-draft'
import {
  WorkshopDiffBadge,
  WorkshopEndpointPills,
  WorkshopFrontDeskCard,
  WorkshopRouteDetails
} from './WorkshopBlueprintParts'
import { WORKSHOP_GUARDRAIL_KEYS } from './workshop-draft'
import { workshopCheckInLabel, workshopGuardrailLabel } from './workshop-labels'

// Caps the stagger so a long team still finishes its reveal quickly.
function staggerStyle(index: number): React.CSSProperties {
  return { '--cbw-i': Math.min(index, 8) } as React.CSSProperties
}

function BlueprintRouteCard({
  route,
  index,
  diffKind
}: {
  route: AgentModeRouteRule
  index: number
  diffKind: 'added' | 'modified' | undefined
}): React.JSX.Element {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const title = splitBilingualLabel(route.label, preferCjk)
  return (
    <article
      className="cbw-bp-card cbw-reveal"
      data-diff={diffKind}
      data-disabled={route.enabled ? undefined : ''}
      style={staggerStyle(index + 2)}
    >
      <div className="cbw-bp-card-top">
        <div className="cbw-bp-card-title">
          <AgentModeKnightAvatar agent={route.endpoint.agent} size={22} />
          <span className="truncate">{title.primary}</span>
          {title.secondary ? <small>{title.secondary}</small> : null}
        </div>
        {diffKind ? <WorkshopDiffBadge kind={diffKind} /> : null}
      </div>
      <div className="cbw-bp-pills">
        <WorkshopEndpointPills endpoint={route.endpoint} />
        <Badge>{agentModePermissionShortLabel(route.permissionScope, t)}</Badge>
        {route.enabled ? null : (
          <Badge>{t('customBayWorkshop.blueprint.routeOff', 'Paused')}</Badge>
        )}
      </div>
      <WorkshopRouteDetails when={route.when} instructions={route.instructions} />
    </article>
  )
}

function RemovedRoutes({ routes }: { routes: AgentModeRouteDiff[] }): React.JSX.Element | null {
  if (routes.length === 0) {
    return null
  }
  return (
    <ul className="cbw-bp-removed cbw-reveal">
      {routes.map((route) => (
        <li key={route.routeId}>
          <WorkshopDiffBadge kind="removed" />
          <s>{route.label}</s>
        </li>
      ))}
    </ul>
  )
}

/** The live team the confirm button would save, with what the latest AI turn changed. */
export function WorkshopBlueprint({
  draft,
  lastDiff,
  revision
}: {
  draft: AgentModeProfile | null
  lastDiff: WorkshopLastDiff | null
  revision: number
}): React.JSX.Element {
  const t = useTranslate()
  if (!draft) {
    return (
      <div className="cbw-bp-empty cbw-reveal">
        <Sparkles className="size-5" />
        <p className="cbw-bp-empty-title">
          {t('customBayWorkshop.blueprint.emptyTitle', 'No team draft yet')}
        </p>
        <p>
          {t(
            'customBayWorkshop.blueprint.emptyHint',
            'Describe the team you want on the left, or start from an example. The blueprint appears here.'
          )}
        </p>
      </div>
    )
  }
  const diff = lastDiff?.diff
  const metaBadges = diff && !lastDiff.fromScratch ? diff : null
  const routeKinds = new Map<string, 'added' | 'modified'>()
  for (const entry of diff?.routes ?? []) {
    if (entry.kind !== 'removed') {
      routeKinds.set(entry.routeId, entry.kind)
    }
  }
  const removed = diff?.routes.filter((entry) => entry.kind === 'removed') ?? []
  const guardrails = WORKSHOP_GUARDRAIL_KEYS.filter((key) => draft.guardrails[key])
  const checkIn = draft.supervisorCheckInMinutes ?? 5
  return (
    <div key={revision} className="cbw-blueprint">
      <section
        className="cbw-bp-card cbw-reveal"
        data-diff={metaBadges?.metaChanged ? 'modified' : undefined}
      >
        <div className="cbw-bp-card-top">
          <h3 className="cbw-bp-name">
            {draft.name.trim() || t('customBayWorkshop.blueprint.untitled', 'Untitled team')}
          </h3>
          {metaBadges?.metaChanged ? <WorkshopDiffBadge kind="modified" /> : null}
        </div>
        {draft.description.trim() ? <p className="cbw-bp-desc">{draft.description}</p> : null}
      </section>
      <WorkshopFrontDeskCard
        endpoint={draft.frontDesk}
        changed={Boolean(metaBadges?.frontDeskChanged)}
      />
      <div className="cbw-bp-heading">
        {t('customBayWorkshop.blueprint.routes', 'Roles · {{n}}', { n: draft.routes.length })}
      </div>
      {draft.routes.length === 0 ? (
        <p className="cbw-bp-muted">
          {t(
            'customBayWorkshop.blueprint.noRoutes',
            'No roles yet: the Front-Desk handles everything.'
          )}
        </p>
      ) : (
        draft.routes.map((route, index) => (
          <BlueprintRouteCard
            key={route.id}
            route={route}
            index={index}
            diffKind={routeKinds.get(route.id)}
          />
        ))
      )}
      <RemovedRoutes routes={removed} />
      <section
        className="cbw-bp-card cbw-reveal"
        data-diff={metaBadges?.guardrailsChanged ? 'modified' : undefined}
        style={staggerStyle(draft.routes.length + 2)}
      >
        <div className="cbw-bp-card-top">
          <span className="cbw-bp-card-title">
            {t('customBayWorkshop.blueprint.guardrails', 'Guardrails')}
          </span>
          {metaBadges?.guardrailsChanged ? <WorkshopDiffBadge kind="modified" /> : null}
        </div>
        <div className="cbw-bp-pills">
          {guardrails.length > 0 ? (
            guardrails.map((key) => <Badge key={key}>{workshopGuardrailLabel(key, t)}</Badge>)
          ) : (
            <span className="cbw-bp-muted">
              {t('customBayWorkshop.blueprint.noGuardrails', 'None enabled')}
            </span>
          )}
        </div>
      </section>
      <section
        className="cbw-bp-card cbw-bp-row cbw-reveal"
        data-diff={metaBadges?.checkInChanged ? 'modified' : undefined}
        style={staggerStyle(draft.routes.length + 3)}
      >
        <span className="cbw-bp-card-title">
          {t('customBayWorkshop.checkIn.label', 'Supervisor check-in')}
        </span>
        <span className="cbw-bp-row-end">
          <Badge>{workshopCheckInLabel(checkIn, t)}</Badge>
          {metaBadges?.checkInChanged ? <WorkshopDiffBadge kind="modified" /> : null}
        </span>
      </section>
    </div>
  )
}
