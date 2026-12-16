import { useId } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'
import { agentModePermissionLabel } from '@/components/settings/agent-modes/agent-mode-labels'
import type { AgentModeModelOption } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { parseAgentModePermissionScope } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import {
  AGENT_MODE_PERMISSION_SCOPES,
  type AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'
import type { RouteCompletionStatus } from './use-route-completion'
import { WorkshopEndpointEditor } from './WorkshopEndpointEditor'

type WorkshopRouteEditorProps = {
  route: AgentModeRouteRule
  models: readonly AgentModeModelOption[]
  completion: RouteCompletionStatus | undefined
  onChange: (next: AgentModeRouteRule) => void
  onDelete: () => void
  onComplete: () => void
  onCancelComplete: () => void
}

function CompletionControls({
  completion,
  onComplete,
  onCancelComplete
}: Pick<WorkshopRouteEditorProps, 'completion' | 'onComplete' | 'onCancelComplete'>) {
  const t = useTranslate()
  if (completion?.kind === 'pending') {
    return (
      <div className="cbw-route-ai" role="status">
        <LoadingSpinner className="size-3.5" />
        <span>{t('customBayWorkshop.manual.completing', 'Drafting when and instructions…')}</span>
        <Button type="button" variant="ghost" size="xs" onClick={onCancelComplete}>
          {t('customBayWorkshop.ai.cancel', 'Cancel')}
        </Button>
      </div>
    )
  }
  return (
    <div className="cbw-route-ai">
      <Button type="button" variant="outline" size="xs" onClick={onComplete}>
        {t('customBayWorkshop.manual.complete', '✨ AI: fill in routing and instructions')}
      </Button>
      {completion?.kind === 'error' ? (
        <span className="cbw-route-ai-error" role="alert">
          {t('customBayWorkshop.manual.completeFailed', 'Not filled in: {{error}}', {
            error: completion.message
          })}
          <Button type="button" variant="link-quiet" size="inlineText" onClick={onComplete}>
            <RotateCcw />
            {t('customBayWorkshop.ai.retry', 'Retry')}
          </Button>
        </span>
      ) : null}
    </div>
  )
}

/** One role card: label, routing rule, instructions, scope, endpoint, and AI fill-in for this card only. */
export function WorkshopRouteEditor({
  route,
  models,
  completion,
  onChange,
  onDelete,
  onComplete,
  onCancelComplete
}: WorkshopRouteEditorProps): React.JSX.Element {
  const t = useTranslate()
  const fieldId = useId()
  const completing = completion?.kind === 'pending'
  return (
    <article
      className="cbw-route cbw-reveal"
      data-ai-active={completing ? '' : undefined}
      data-disabled={route.enabled ? undefined : ''}
    >
      <div className="cbw-route-head">
        <Input
          value={route.label}
          aria-label={t('customBayWorkshop.manual.routeLabel', 'Role name')}
          placeholder={t('customBayWorkshop.manual.routeLabel', 'Role name')}
          className="h-8 flex-1"
          onChange={(event) => onChange({ ...route, label: event.target.value })}
        />
        <label className="cbw-inline-switch">
          <span>{t('customBayWorkshop.manual.routeEnabled', 'On')}</span>
          <Switch
            checked={route.enabled}
            onCheckedChange={(enabled) => onChange({ ...route, enabled })}
          />
        </label>
        <Button
          type="button"
          variant="ghost-muted-destructive"
          size="icon-xs"
          aria-label={t('customBayWorkshop.manual.deleteRoute', 'Delete role')}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="cbw-route-text">
        <div className="cbw-field">
          <label htmlFor={`${fieldId}-when`} className="cbw-field-label">
            {t('customBayWorkshop.blueprint.when', 'When to route')}
          </label>
          <Textarea
            id={`${fieldId}-when`}
            value={route.when}
            rows={3}
            disabled={completing}
            placeholder={t(
              'settings.agentModes.route.whenPlaceholder',
              'Describe the scenario or condition...'
            )}
            onChange={(event) => onChange({ ...route, when: event.target.value })}
          />
        </div>
        <div className="cbw-field">
          <label htmlFor={`${fieldId}-instructions`} className="cbw-field-label">
            {t('customBayWorkshop.blueprint.instructions', 'Role instructions')}
          </label>
          <Textarea
            id={`${fieldId}-instructions`}
            value={route.instructions}
            rows={3}
            disabled={completing}
            placeholder={t(
              'settings.agentModes.route.instructionsPlaceholder',
              'Specify output artifacts, checks, or restrictions...'
            )}
            onChange={(event) => onChange({ ...route, instructions: event.target.value })}
          />
        </div>
      </div>
      <CompletionControls
        completion={completion}
        onComplete={onComplete}
        onCancelComplete={onCancelComplete}
      />
      <div className="cbw-field cbw-route-scope">
        <label htmlFor={`${fieldId}-scope`} className="cbw-field-label">
          {t('customBayWorkshop.manual.scope', 'Permission scope')}
        </label>
        <Select
          value={route.permissionScope}
          onValueChange={(scope) =>
            onChange({
              ...route,
              permissionScope: parseAgentModePermissionScope(scope, route.permissionScope)
            })
          }
        >
          <SelectTrigger id={`${fieldId}-scope`} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AGENT_MODE_PERMISSION_SCOPES.map((scope) => (
              <SelectItem key={scope} value={scope}>
                {agentModePermissionLabel(scope, t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <WorkshopEndpointEditor
        endpoint={route.endpoint}
        models={models}
        onChange={(endpoint) => onChange({ ...route, endpoint })}
      />
    </article>
  )
}
