import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useTranslate } from '@/i18n/use-translate'
import { DraftInput, DraftTextarea } from './agent-mode-draft-fields'
import {
  agentModeEffortLabel,
  agentModeLaunchHint,
  agentModePermissionLabel
} from './agent-mode-labels'
import { useAgentModeModelCatalog } from './use-agent-mode-model-catalog'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import {
  parseAgentModeEffortLevel,
  parseAgentModePermissionScope
} from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import {
  AGENT_MODE_EFFORT_LEVELS,
  AGENT_MODE_PERMISSION_SCOPES,
  type AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'

type AgentModeRouteCardProps = {
  route: AgentModeRouteRule
  index: number
  total: number
  onChange: (next: AgentModeRouteRule) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
}

export function AgentModeRouteCard({
  route,
  index,
  total,
  onChange,
  onMove,
  onDelete
}: AgentModeRouteCardProps): React.JSX.Element {
  const t = useTranslate()
  const fallback = route.fallback
  const launchHint = agentModeLaunchHint(route.endpoint, t)
  const modelsByAgent = useAgentModeModelCatalog([route.endpoint.agent])
  const liveModels = modelsByAgent[route.endpoint.agent] ?? []
  const ultracodeEnabled = route.endpoint.ultracode !== false
  const updateEndpoint = (patch: Partial<AgentModeRouteRule['endpoint']>) =>
    onChange({ ...route, endpoint: { ...route.endpoint, ...patch } })

  return (
    <div data-art-route-editor="">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="space-y-1">
          <Label variant="settings">
            {t('settings.agentModes.route.when', 'When to route here')}
          </Label>
          <DraftTextarea
            value={route.when}
            onCommit={(when) => onChange({ ...route, when })}
            rows={2}
            className="min-h-14"
            placeholder={t(
              'settings.agentModes.route.whenPlaceholder',
              'Describe the scenario or condition...'
            )}
          />
        </div>
        <div className="space-y-1">
          <Label variant="settings">
            {t('settings.agentModes.route.instructions', 'Role instructions & boundaries')}
          </Label>
          <DraftTextarea
            value={route.instructions}
            onCommit={(instructions) => onChange({ ...route, instructions })}
            rows={2}
            className="min-h-14"
            placeholder={t(
              'settings.agentModes.route.instructionsPlaceholder',
              'Specify output artifacts, checks, or restrictions...'
            )}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label variant="settings">{t('settings.agentModes.route.agent', 'Agent CLI')}</Label>
          <Select
            value={route.endpoint.agent}
            onValueChange={(agent) =>
              updateEndpoint({
                agent,
                model: agent === route.endpoint.agent ? route.endpoint.model : ''
              })
            }
          >
            <SelectTrigger size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AGENT_MODE_SELECTABLE_AGENTS.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label variant="settings">
            {t('settings.agentModes.route.model', 'Sub-model ID (optional)')}
          </Label>
          {liveModels.length > 0 ? (
            <Select
              value={route.endpoint.model.trim() || '__default__'}
              onValueChange={(value) =>
                updateEndpoint({ model: value === '__default__' ? '' : value })
              }
            >
              <SelectTrigger size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__default__">
                  {t('dutyDesk.modeFormation.defaultModel', '默认子模型 (Auto)')}
                </SelectItem>
                {route.endpoint.model.trim() &&
                !liveModels.some((item) => item.id === route.endpoint.model.trim()) ? (
                  <SelectItem value={route.endpoint.model.trim()}>
                    {route.endpoint.model.trim()}
                  </SelectItem>
                ) : null}
                {liveModels.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <DraftInput
            value={route.endpoint.model}
            onCommit={(model) => updateEndpoint({ model })}
            placeholder={t(
              'settings.agentModes.route.modelPlaceholder',
              'e.g. gemini-4-neon / claude-opus-5-6 / gpt-6.3-astra'
            )}
            variant="code"
            className="h-8"
          />
        </div>

        <div className="space-y-1">
          <Label variant="settings">
            {t('settings.agentModes.route.effort', 'Thinking effort')}
          </Label>
          <Select
            value={route.endpoint.effort}
            onValueChange={(effort) =>
              updateEndpoint({ effort: parseAgentModeEffortLevel(effort, route.endpoint.effort) })
            }
          >
            <SelectTrigger size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AGENT_MODE_EFFORT_LEVELS.map((effort) => (
                <SelectItem key={effort} value={effort}>
                  {agentModeEffortLabel(effort, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label variant="settings">
            {t('settings.agentModes.route.scope', 'Permission scope')}
          </Label>
          <Select
            value={route.permissionScope}
            onValueChange={(scope) =>
              onChange({
                ...route,
                permissionScope: parseAgentModePermissionScope(scope, route.permissionScope)
              })
            }
          >
            <SelectTrigger size="sm" className="w-full">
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
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {launchHint ? (
          <p className="text-[11px] leading-snug text-muted-foreground">{launchHint}</p>
        ) : (
          <span />
        )}
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <span>{t('settings.agentModes.endpoint.ultracode', 'Ultracode mode')}</span>
          <Switch
            checked={ultracodeEnabled}
            onCheckedChange={(ultracode) => updateEndpoint({ ultracode })}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-3 py-2">
        <span className="text-xs text-muted-foreground">
          {t('settings.agentModes.route.fallbackLabel', 'Fallback when primary CLI unavailable:')}
        </span>
        <Select
          value={fallback?.agent ?? '__none__'}
          onValueChange={(value) => {
            if (value === '__none__') {
              onChange({ ...route, fallback: null })
              return
            }
            onChange({
              ...route,
              fallback: {
                agent: value,
                model: fallback?.model ?? '',
                effort: fallback?.effort ?? route.endpoint.effort
              }
            })
          }}
        >
          <SelectTrigger size="xs" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">
              {t('settings.agentModes.route.noFallback', 'No fallback')}
            </SelectItem>
            {AGENT_MODE_SELECTABLE_AGENTS.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {fallback ? (
          <>
            <DraftInput
              value={fallback.model}
              onCommit={(model) => onChange({ ...route, fallback: { ...fallback, model } })}
              placeholder={t(
                'settings.agentModes.route.fallbackModelPlaceholder',
                'fallback model'
              )}
              variant="code"
              className="h-7 w-40"
            />
            <Select
              value={fallback.effort}
              onValueChange={(effort) =>
                onChange({
                  ...route,
                  fallback: {
                    ...fallback,
                    effort: parseAgentModeEffortLevel(effort, fallback.effort)
                  }
                })
              }
            >
              <SelectTrigger size="xs" className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AGENT_MODE_EFFORT_LEVELS.map((effort) => (
                  <SelectItem key={effort} value={effort}>
                    {agentModeEffortLabel(effort, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Label variant="settings" className="shrink-0">
          {t('artoria.wp4.route.name', 'Scene name')}
        </Label>
        <DraftInput
          value={route.label}
          onCommit={(label) => onChange({ ...route, label })}
          placeholder={t('settings.agentModes.route.labelPlaceholder', 'Route label')}
          className="h-8 max-w-sm flex-1"
        />
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={t('settings.agentModes.route.moveUp', 'Move rule up')}
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label={t('settings.agentModes.route.moveDown', 'Move rule down')}
          >
            <ArrowDown className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onDelete}
            aria-label={t('settings.agentModes.route.delete', 'Delete rule')}
          >
            <Trash2 className="size-3.5 text-destructive" />
          </Button>
        </div>
      </div>
    </div>
  )
}
