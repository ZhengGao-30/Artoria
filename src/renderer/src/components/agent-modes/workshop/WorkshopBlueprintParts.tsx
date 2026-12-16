import { useId, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useTranslate } from '@/i18n/use-translate'
import { AgentModeKnightAvatar } from '@/components/settings/agent-modes/agent-mode-knights'
import { agentModeEffortShortLabel } from '@/components/settings/agent-modes/agent-mode-labels'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import type { AgentModeEndpoint } from '../../../../../shared/agent-modes/agent-mode-types'

export type WorkshopDiffKind = 'added' | 'modified' | 'removed'

export function workshopAgentLabel(agent: string): string {
  return AGENT_MODE_SELECTABLE_AGENTS.find((item) => item.id === agent)?.label ?? agent
}

export function WorkshopDiffBadge({ kind }: { kind: WorkshopDiffKind }): React.JSX.Element {
  const t = useTranslate()
  const label =
    kind === 'added'
      ? t('customBayWorkshop.diff.added', '+ Added')
      : kind === 'modified'
        ? t('customBayWorkshop.diff.modified', '~ Changed')
        : t('customBayWorkshop.diff.removed', '- Removed')
  return (
    <span className="cbw-diff-badge" data-kind={kind}>
      {label}
    </span>
  )
}

/** Agent, sub-model, effort and Ultracode as quiet pills. */
export function WorkshopEndpointPills({
  endpoint
}: {
  endpoint: AgentModeEndpoint
}): React.JSX.Element {
  const t = useTranslate()
  const model = endpoint.model.trim()
  return (
    <>
      <Badge>{workshopAgentLabel(endpoint.agent)}</Badge>
      <Badge>
        {model ? (
          <span className="font-mono">{model}</span>
        ) : (
          t('customBayWorkshop.blueprint.defaultModel', 'Default model')
        )}
      </Badge>
      <Badge>{agentModeEffortShortLabel(endpoint.effort, t)}</Badge>
      {endpoint.ultracode !== false ? <Badge>Ultracode</Badge> : null}
    </>
  )
}

export function WorkshopFrontDeskCard({
  endpoint,
  changed
}: {
  endpoint: AgentModeEndpoint
  changed: boolean
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <section
      className="cbw-bp-card cbw-reveal"
      data-lead=""
      data-diff={changed ? 'modified' : undefined}
    >
      <div className="cbw-bp-card-top">
        <div className="cbw-bp-card-title">
          <AgentModeKnightAvatar agent={endpoint.agent} size={24} />
          <span>{t('customBayWorkshop.blueprint.frontDesk', 'Front-Desk lead')}</span>
        </div>
        {changed ? <WorkshopDiffBadge kind="modified" /> : null}
      </div>
      <div className="cbw-bp-pills">
        <WorkshopEndpointPills endpoint={endpoint} />
      </div>
    </section>
  )
}

/** The folded `when` / `instructions` of one route; the chevron leads, per the fold-arrow rule. */
export function WorkshopRouteDetails({
  when,
  instructions
}: {
  when: string
  instructions: string
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const detailId = useId()
  return (
    <>
      <button
        type="button"
        className="cbw-bp-disclosure"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        {t('customBayWorkshop.blueprint.details', 'When to route · Role instructions')}
      </button>
      {open ? (
        <div id={detailId} className="cbw-bp-detail cbw-reveal">
          <strong>{t('customBayWorkshop.blueprint.when', 'When to route')}</strong>
          <p>{when.trim() || '—'}</p>
          <strong>{t('customBayWorkshop.blueprint.instructions', 'Role instructions')}</strong>
          <p>{instructions.trim() || '—'}</p>
        </div>
      ) : null}
    </>
  )
}
