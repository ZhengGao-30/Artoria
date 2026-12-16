import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import {
  agentModeKnight,
  splitBilingualLabel
} from '@/components/settings/agent-modes/agent-mode-knights'
import {
  agentModeEffortShortLabel,
  agentModePermissionShortLabel
} from '@/components/settings/agent-modes/agent-mode-labels'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import type {
  AgentModeDiffSummary,
  AgentModeRouteDiff
} from '../../../../shared/agent-modes/agent-mode-architect-types'
import type {
  AgentModeEndpoint,
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../shared/agent-modes/agent-mode-types'

type DiffKind = AgentModeRouteDiff['kind']

type DiffRow = {
  key: string
  kind: DiffKind
  title: string
  detail: string
  /** Routes expand to their trigger and role notes: after values, or before values once removed. */
  route?: AgentModeRouteRule
}

function routeFieldLabel(field: string, t: Translate): string {
  switch (field) {
    case 'label':
      return t('agentModes.aiAssist.field.label', 'name')
    case 'when':
      return t('agentModes.aiAssist.field.when', 'trigger')
    case 'instructions':
      return t('agentModes.aiAssist.field.instructions', 'role notes')
    case 'permissionScope':
      return t('agentModes.aiAssist.field.permission', 'permission')
    case 'enabled':
      return t('agentModes.aiAssist.field.enabled', 'enabled')
    case 'agent':
      return t('agentModes.aiAssist.field.agent', 'agent')
    case 'model':
      return t('agentModes.aiAssist.field.model', 'sub-model')
    case 'effort':
      return t('agentModes.aiAssist.field.effort', 'thinking effort')
    case 'ultracode':
      return 'Ultracode'
    case 'fallback':
      return t('agentModes.aiAssist.field.fallback', 'fallback')
    default:
      return field
  }
}

function buildDiffRows(
  before: AgentModeProfile,
  after: AgentModeProfile,
  diff: AgentModeDiffSummary,
  t: Translate,
  preferCjk: boolean
): DiffRow[] {
  const endpointText = (endpoint: AgentModeEndpoint): string =>
    [
      agentModeKnight(endpoint.agent).name,
      endpoint.model.trim() || t('agentModes.aiAssist.defaultModel', 'default model'),
      agentModeEffortShortLabel(endpoint.effort, t)
    ].join(' · ')
  const primary = (label: string): string => splitBilingualLabel(label, preferCjk).primary
  const rows: DiffRow[] = []
  if (diff.metaChanged) {
    rows.push({
      key: 'meta',
      kind: 'modified',
      title: t('agentModes.aiAssist.diff.meta', 'Name and description'),
      detail:
        before.name === after.name
          ? t('agentModes.aiAssist.diff.descriptionUpdated', 'Description updated')
          : `${primary(before.name)} → ${primary(after.name)}`
    })
  }
  if (diff.frontDeskChanged) {
    rows.push({
      key: 'front-desk',
      kind: 'modified',
      title: t('agentModes.aiAssist.diff.frontDesk', 'Front desk'),
      detail: endpointText(after.frontDesk)
    })
  }
  if (diff.checkInChanged) {
    const minutes = after.supervisorCheckInMinutes ?? 5
    rows.push({
      key: 'check-in',
      kind: 'modified',
      title: t('agentModes.aiAssist.diff.checkIn', 'Scheduled review'),
      detail:
        minutes === 0
          ? t('agentModes.aiAssist.diff.checkInOff', 'Off')
          : t('agentModes.aiAssist.diff.checkInEvery', 'Every {{n}} min', { n: minutes })
    })
  }
  if (diff.guardrailsChanged) {
    const keys = Object.keys(after.guardrails) as (keyof AgentModeProfile['guardrails'])[]
    rows.push({
      key: 'guardrails',
      kind: 'modified',
      title: t('agentModes.aiAssist.diff.guardrails', 'Guardrails'),
      detail: t('agentModes.aiAssist.diff.guardrailsCount', '{{count}} changed', {
        count: keys.filter((key) => before.guardrails[key] !== after.guardrails[key]).length
      })
    })
  }
  for (const change of diff.routes) {
    const route = change.kind === 'removed' ? change.before : change.after
    if (!route) {
      continue
    }
    rows.push({
      key: `route:${change.routeId}`,
      kind: change.kind,
      title: primary(route.label),
      detail:
        change.kind === 'modified'
          ? t('agentModes.aiAssist.diff.changedFields', 'Changed: {{fields}}', {
              fields: (change.changedFields ?? [])
                .map((field) => routeFieldLabel(field, t))
                .join(preferCjk ? '、' : ', ')
            })
          : `${endpointText(route.endpoint)} · ${agentModePermissionShortLabel(route.permissionScope, t)}`,
      route
    })
  }
  return rows
}

function DiffBadge({ kind }: { kind: DiffKind }): React.JSX.Element {
  const t = useTranslate()
  const text =
    kind === 'added'
      ? t('agentModes.aiAssist.diff.added', '+ Added')
      : kind === 'modified'
        ? t('agentModes.aiAssist.diff.modified', '~ Changed')
        : t('agentModes.aiAssist.diff.removed', '- Removed')
  return (
    <span className="mode-ai-diff-badge" data-kind={kind}>
      {text}
    </span>
  )
}

function DiffRouteDetail({ route }: { route: AgentModeRouteRule }): React.JSX.Element {
  const t = useTranslate()
  const notSet = t('agentModes.aiAssist.diff.notSet', 'Not set')
  return (
    <dl className="mode-ai-diff-detail">
      <dt>{t('agentModes.aiAssist.diff.when', 'When to route')}</dt>
      <dd>{route.when.trim() || notSet}</dd>
      <dt>{t('agentModes.aiAssist.diff.instructions', 'Role notes')}</dt>
      <dd>{route.instructions.trim() || notSet}</dd>
    </dl>
  )
}

/** The compact preview of what an AI edit would change; nothing is saved until the user applies it. */
export function AgentModeDiffPreview({
  summary,
  before,
  proposed,
  diff,
  empty,
  stale,
  onDiscard,
  onApply,
  onRepreview
}: {
  summary: string
  before: AgentModeProfile
  proposed: AgentModeProfile | null
  diff: AgentModeDiffSummary | null
  empty: boolean
  stale: boolean
  onDiscard: () => void
  onApply: () => void
  onRepreview: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const rows = proposed && diff && !empty ? buildDiffRows(before, proposed, diff, t, preferCjk) : []
  const toggleRow = (key: string): void =>
    setExpanded((current) => {
      const next = new Set(current)
      if (!next.delete(key)) {
        next.add(key)
      }
      return next
    })

  return (
    <div
      className="mode-ai-diff"
      role="region"
      aria-label={t('agentModes.aiAssist.diff.title', 'Preview')}
    >
      <div className="mode-ai-diff-head">
        <p className="mode-ai-diff-summary" title={summary}>
          {summary || t('agentModes.aiAssist.diff.noSummary', 'Proposed route changes')}
        </p>
        <span className="mode-ai-diff-tag">{t('agentModes.aiAssist.diff.title', 'Preview')}</span>
      </div>
      {rows.length === 0 ? (
        <p className="mode-ai-diff-empty">
          {t('agentModes.aiAssist.noChanges', 'The AI proposed no changes')}
        </p>
      ) : (
        <ul className="mode-ai-diff-list">
          {rows.map((row) => {
            const open = expanded.has(row.key)
            return (
              <li key={row.key} className="mode-ai-diff-row">
                {row.route ? (
                  <button
                    type="button"
                    className="mode-ai-diff-row-top"
                    aria-expanded={open}
                    onClick={() => toggleRow(row.key)}
                  >
                    <DiffBadge kind={row.kind} />
                    <span className="mode-ai-diff-title">{row.title}</span>
                    <ChevronDown className="mode-ai-diff-chevron size-3" aria-hidden />
                  </button>
                ) : (
                  <div className="mode-ai-diff-row-top">
                    <DiffBadge kind={row.kind} />
                    <span className="mode-ai-diff-title">{row.title}</span>
                  </div>
                )}
                <p className="mode-ai-diff-sub">{row.detail}</p>
                {open && row.route ? <DiffRouteDetail route={row.route} /> : null}
              </li>
            )
          })}
        </ul>
      )}
      {stale ? (
        <div className="mode-ai-diff-stale" role="status">
          <span>{t('agentModes.aiAssist.stale', 'Routes changed elsewhere. Preview again.')}</span>
          <Button type="button" variant="outline" size="xs" onClick={onRepreview}>
            {t('agentModes.aiAssist.repreview', 'Preview again')}
          </Button>
        </div>
      ) : null}
      <div className="mode-ai-diff-actions">
        <Button type="button" variant="ghost" size="xs" onClick={onDiscard}>
          {t('common.cancel', 'Cancel')}
        </Button>
        {rows.length > 0 ? (
          <Button type="button" size="xs" disabled={stale} onClick={onApply}>
            {t('agentModes.aiAssist.apply', 'Apply')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
