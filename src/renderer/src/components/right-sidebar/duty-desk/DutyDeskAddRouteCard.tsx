import { useState } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { agentModePermissionLabel } from '@/components/settings/agent-modes/agent-mode-labels'
import { useAgentModeModelCatalog } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate } from '@/i18n/use-translate'
import { parseAgentModePermissionScope } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import {
  AGENT_MODE_PERMISSION_SCOPES,
  type AgentModeEndpoint,
  type AgentModePermissionScope,
  type AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'
import { DutyDeskEndpointControls } from './DutyDeskEndpointControls'
import { concisePermissionText } from './duty-desk-dispatch-prompt'

const INITIAL_DRAFT_ENDPOINT: AgentModeEndpoint = {
  agent: 'claude',
  model: '',
  effort: 'xhigh',
  ultracode: true
}

/** The inline "new route" form; it owns its draft so closing it always starts the next one clean. */
export function DutyDeskAddRouteCard({
  preferCjk,
  worktreeId,
  onAdd,
  onClose
}: {
  preferCjk: boolean
  worktreeId: string | null
  onAdd: (route: AgentModeRouteRule) => void
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [draftLabel, setDraftLabel] = useState('')
  const [draftWhen, setDraftWhen] = useState('')
  const [draftScope, setDraftScope] = useState<AgentModePermissionScope>('workspace-write')
  const [draftEndpoint, setDraftEndpoint] = useState<AgentModeEndpoint>(INITIAL_DRAFT_ENDPOINT)
  const modelsByAgent = useAgentModeModelCatalog([draftEndpoint.agent], worktreeId)

  const handleAdd = (): void => {
    const label = draftLabel.trim()
    if (!label) {
      toast.error(t('dutyDesk.modeFormation.routeNameRequired', '请填写分工环节名称'))
      return
    }
    onAdd({
      id: `route-${Date.now().toString(36)}`,
      label,
      when: draftWhen.trim() || 'On matching request.',
      endpoint: { ...draftEndpoint },
      fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
      permissionScope: draftScope,
      instructions: '',
      enabled: true
    })
    toast.success(
      t('dutyDesk.modeFormation.routeAdded', '已新增分工「{{route}}」', { route: label })
    )
    onClose()
  }

  return (
    <div className="duty-desk-mode-card duty-desk-add-card">
      <div className="duty-desk-mode-card-top">
        <span className="text-xs font-medium">
          {t('dutyDesk.modeFormation.addRouteTitle', '新增分工环节')}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={onClose}
          aria-label={t('common.cancel', '取消')}
        >
          <X className="size-3 text-muted-foreground" />
        </Button>
      </div>
      <Input
        value={draftLabel}
        density="compact"
        onChange={(e) => setDraftLabel(e.target.value)}
        placeholder={t('dutyDesk.modeFormation.routeNamePlaceholder', '环节名称，如：基准对比实验')}
      />
      <div className="duty-desk-mode-controls">
        <Input
          value={draftWhen}
          density="compact"
          onChange={(e) => setDraftWhen(e.target.value)}
          placeholder={t('dutyDesk.modeFormation.routeWhenPlaceholder', '何时触发（可选）')}
          className="h-6 min-w-0 flex-1"
        />
        <Select
          value={draftScope}
          onValueChange={(value) => setDraftScope(parseAgentModePermissionScope(value, draftScope))}
        >
          <SelectTrigger
            size="xs"
            className="h-6 w-[84px] shrink-0"
            aria-label={t('settings.agentModes.route.scope', '权限范围')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AGENT_MODE_PERMISSION_SCOPES.map((scope) => (
              <SelectItem key={scope} value={scope} title={agentModePermissionLabel(scope, t)}>
                {concisePermissionText(scope, preferCjk)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DutyDeskEndpointControls
        endpoint={draftEndpoint}
        models={modelsByAgent[draftEndpoint.agent] ?? []}
        agentAriaLabel={t('settings.agentModes.route.agent', '智能体 CLI')}
        effortAriaLabel={t('settings.agentModes.route.effort', '思考深度')}
        modelAriaLabel={t('dutyDesk.modeFormation.defaultModel', '子模型')}
        onChange={setDraftEndpoint}
      />
      <div className="flex items-center justify-end gap-1.5 pt-0.5">
        <Button type="button" variant="ghost" size="xs" onClick={onClose}>
          {t('common.cancel', '取消')}
        </Button>
        <Button type="button" size="xs" onClick={handleAdd}>
          {t('dutyDesk.modeFormation.confirmAddRoute', '确认添加')}
        </Button>
      </div>
    </div>
  )
}
