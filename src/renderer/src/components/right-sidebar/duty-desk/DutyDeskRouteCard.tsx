import { Play, Trash2 } from 'lucide-react'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { agentModePermissionLabel } from '@/components/settings/agent-modes/agent-mode-labels'
import type { AgentModeModelOption } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useTranslate } from '@/i18n/use-translate'
import type {
  AgentModeEndpoint,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'
import { DutyDeskEndpointControls } from './DutyDeskEndpointControls'
import { concisePermissionText } from './duty-desk-dispatch-prompt'

/** One specialist route: dispatch, delete (with undo upstream), enable switch and inline endpoint swap. */
export function DutyDeskRouteCard({
  route,
  preferCjk,
  models,
  onDispatch,
  onDelete,
  onToggleEnabled,
  onChangeEndpoint
}: {
  route: AgentModeRouteRule
  preferCjk: boolean
  models: readonly AgentModeModelOption[]
  onDispatch: () => void
  onDelete: () => void
  onToggleEnabled: (enabled: boolean) => void
  onChangeEndpoint: (endpoint: AgentModeEndpoint) => void
}): React.JSX.Element {
  const t = useTranslate()
  const title = splitBilingualLabel(route.label, preferCjk).primary
  const dispatchLabel = t('dutyDesk.modeFormation.dispatchRoute', '派发「{{route}}」', {
    route: title
  })
  const deleteLabel = t('dutyDesk.modeFormation.deleteRoute', '删除「{{route}}」', { route: title })
  return (
    <div className="duty-desk-mode-card" data-disabled={route.enabled ? undefined : 'true'}>
      <div className="duty-desk-mode-card-top">
        <span className="truncate text-xs font-medium" title={route.label}>
          {title}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className="duty-desk-mode-badge"
            title={agentModePermissionLabel(route.permissionScope, t)}
          >
            {concisePermissionText(route.permissionScope, preferCjk)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!route.enabled}
            onClick={onDispatch}
            title={dispatchLabel}
            aria-label={dispatchLabel}
          >
            <Play className="size-3 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onDelete}
            title={deleteLabel}
            aria-label={deleteLabel}
          >
            <Trash2 className="size-3 text-muted-foreground" />
          </Button>
          <Switch checked={route.enabled} aria-label={title} onCheckedChange={onToggleEnabled} />
        </div>
      </div>
      <DutyDeskEndpointControls
        endpoint={route.endpoint}
        disabled={!route.enabled}
        models={models}
        agentAriaLabel={title}
        effortAriaLabel={t('dutyDesk.modeFormation.routeEffort', '{{route}} 思考深度', {
          route: title
        })}
        modelAriaLabel={t('dutyDesk.modeFormation.routeSubModel', '{{route}} 子模型', {
          route: title
        })}
        onChange={onChangeEndpoint}
      />
    </div>
  )
}
