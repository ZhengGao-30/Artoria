import { useId } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useTranslate } from '@/i18n/use-translate'
import { DraftInput } from '@/components/settings/agent-modes/agent-mode-draft-fields'
import { AgentModeKnightAvatar } from '@/components/settings/agent-modes/agent-mode-knights'
import { agentModeEffortLabel } from '@/components/settings/agent-modes/agent-mode-labels'
import type { AgentModeModelOption } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import { parseAgentModeEffortLevel } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import {
  AGENT_MODE_EFFORT_LEVELS,
  type AgentModeEndpoint
} from '../../../../../shared/agent-modes/agent-mode-types'

const DEFAULT_MODEL = '__default__'

/** Agent, sub-model, effort and Ultracode for one endpoint (Front-Desk or a role). */
export function WorkshopEndpointEditor({
  endpoint,
  models,
  onChange
}: {
  endpoint: AgentModeEndpoint
  models: readonly AgentModeModelOption[]
  onChange: (next: AgentModeEndpoint) => void
}): React.JSX.Element {
  const t = useTranslate()
  const fieldId = useId()
  const model = endpoint.model.trim()
  const customModel = model && !models.some((item) => item.id === model) ? model : null
  return (
    <div className="cbw-endpoint">
      <div className="cbw-field">
        <label htmlFor={`${fieldId}-agent`} className="cbw-field-label">
          {t('customBayWorkshop.endpoint.agent', 'Agent')}
        </label>
        <Select
          value={endpoint.agent}
          onValueChange={(agent) =>
            onChange({ ...endpoint, agent, model: agent === endpoint.agent ? endpoint.model : '' })
          }
        >
          <SelectTrigger id={`${fieldId}-agent`} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AGENT_MODE_SELECTABLE_AGENTS.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                <AgentModeKnightAvatar agent={item.id} size={18} />
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="cbw-field">
        <label htmlFor={`${fieldId}-model`} className="cbw-field-label">
          {t('customBayWorkshop.endpoint.model', 'Sub-model')}
        </label>
        <Select
          value={model || DEFAULT_MODEL}
          onValueChange={(value) =>
            onChange({ ...endpoint, model: value === DEFAULT_MODEL ? '' : value })
          }
        >
          <SelectTrigger id={`${fieldId}-model`} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_MODEL}>
              {t('customBayWorkshop.endpoint.defaultModel', 'Default sub-model (Auto)')}
            </SelectItem>
            {customModel ? <SelectItem value={customModel}>{customModel}</SelectItem> : null}
            {models.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* Any model ID the list doesn't name yet, such as one just rolled out. */}
        <DraftInput
          value={endpoint.model}
          onCommit={(next) => onChange({ ...endpoint, model: next.trim() })}
          placeholder={t(
            'customBayWorkshop.endpoint.customModelPlaceholder',
            'e.g. claude-opus-5-6 / gemini-4-neon'
          )}
          variant="code"
          className="h-8"
        />
      </div>
      <div className="cbw-field">
        <label htmlFor={`${fieldId}-effort`} className="cbw-field-label">
          {t('customBayWorkshop.endpoint.effort', 'Thinking effort')}
        </label>
        <Select
          value={endpoint.effort}
          onValueChange={(effort) =>
            onChange({ ...endpoint, effort: parseAgentModeEffortLevel(effort, endpoint.effort) })
          }
        >
          <SelectTrigger id={`${fieldId}-effort`} size="sm" className="w-full">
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
      <div className="cbw-field cbw-field-switch">
        <label htmlFor={`${fieldId}-ultracode`} className="cbw-field-label">
          Ultracode
        </label>
        <Switch
          id={`${fieldId}-ultracode`}
          checked={endpoint.ultracode !== false}
          onCheckedChange={(ultracode) => onChange({ ...endpoint, ultracode })}
        />
      </div>
    </div>
  )
}
