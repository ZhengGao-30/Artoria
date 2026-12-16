import { Zap } from 'lucide-react'
import { AgentModeKnightAvatar } from '@/components/settings/agent-modes/agent-mode-knights'
import {
  agentModeEffortLabel,
  agentModeEffortShortLabel
} from '@/components/settings/agent-modes/agent-mode-labels'
import type { AgentModeModelOption } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate } from '@/i18n/use-translate'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import { parseAgentModeEffortLevel } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import {
  AGENT_MODE_EFFORT_LEVELS,
  type AgentModeEndpoint
} from '../../../../../shared/agent-modes/agent-mode-types'

const DEFAULT_MODEL_SENTINEL = '__default__'

/** Inline agent / effort / sub-model / Ultracode controls for one Duty Desk endpoint. */
export function DutyDeskEndpointControls({
  endpoint,
  disabled,
  models,
  agentAriaLabel,
  effortAriaLabel,
  modelAriaLabel,
  onChange
}: {
  endpoint: AgentModeEndpoint
  disabled?: boolean
  models: readonly AgentModeModelOption[]
  agentAriaLabel: string
  effortAriaLabel: string
  modelAriaLabel: string
  onChange: (next: AgentModeEndpoint) => void
}): React.JSX.Element {
  const t = useTranslate()
  const ultracodeEnabled = endpoint.ultracode !== false
  const selectedModel = endpoint.model.trim()
  const hasCustomSelectedModel = Boolean(
    selectedModel && !models.some((item) => item.id === selectedModel)
  )
  return (
    <>
      <div className="duty-desk-mode-controls">
        <Select
          value={endpoint.agent}
          disabled={disabled}
          onValueChange={(agent) =>
            onChange({
              ...endpoint,
              agent,
              model: agent === endpoint.agent ? endpoint.model : ''
            })
          }
        >
          <SelectTrigger size="xs" className="h-6 min-w-0 flex-1" aria-label={agentAriaLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AGENT_MODE_SELECTABLE_AGENTS.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                <AgentModeKnightAvatar agent={item.id} size={15} />
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={endpoint.effort}
          disabled={disabled}
          onValueChange={(effort) =>
            onChange({
              ...endpoint,
              effort: parseAgentModeEffortLevel(effort, endpoint.effort)
            })
          }
        >
          <SelectTrigger size="xs" className="h-6 w-[74px] shrink-0" aria-label={effortAriaLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AGENT_MODE_EFFORT_LEVELS.map((effort) => (
              <SelectItem key={effort} value={effort} title={agentModeEffortLabel(effort, t)}>
                {agentModeEffortShortLabel(effort, t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="duty-desk-mode-controls">
        <Select
          value={selectedModel || DEFAULT_MODEL_SENTINEL}
          disabled={disabled}
          onValueChange={(value) =>
            onChange({
              ...endpoint,
              model: value === DEFAULT_MODEL_SENTINEL ? '' : value
            })
          }
        >
          <SelectTrigger size="xs" className="h-6 min-w-0 flex-1" aria-label={modelAriaLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_MODEL_SENTINEL}>
              {t('dutyDesk.modeFormation.defaultModel', '默认子模型 (Auto)')}
            </SelectItem>
            {hasCustomSelectedModel ? (
              <SelectItem value={selectedModel}>{selectedModel}</SelectItem>
            ) : null}
            {models.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          disabled={disabled}
          data-active={ultracodeEnabled ? 'true' : 'false'}
          className="duty-desk-ultra-btn"
          aria-pressed={ultracodeEnabled}
          onClick={() => onChange({ ...endpoint, ultracode: !ultracodeEnabled })}
          title={t(
            'dutyDesk.modeFormation.ultracodeTitle',
            'Ultracode 深度代码模式（默认开启，Claude 聊天自动开启 Ultracode + 极高思考）'
          )}
        >
          <Zap className="size-3" />
          <span>Ultracode</span>
        </button>
      </div>
    </>
  )
}
