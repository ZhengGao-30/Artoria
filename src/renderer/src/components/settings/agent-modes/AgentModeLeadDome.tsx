import type React from 'react'
import { useId } from 'react'
import artoriaPortrait from '@/assets/brand/artoria-portrait.webp'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useTranslate } from '@/i18n/use-translate'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'
import {
  AGENT_MODE_EFFORT_LEVELS,
  type AgentModeEndpoint
} from '../../../../../shared/agent-modes/agent-mode-types'
import { SettingsSegmentedControl } from '../form-controls/SettingsSegmentedControl'
import { DraftInput } from './agent-mode-draft-fields'
import { AgentModeKnightAvatar } from './agent-mode-knights'
import {
  agentModeEffortLabel,
  agentModeEffortShortLabel,
  agentModeLaunchHint
} from './agent-mode-labels'
import { useAgentModeModelCatalog } from './use-agent-mode-model-catalog'

const DOME_STYLE: React.CSSProperties & Record<'--art-dome-w' | '--art-dome-h', string> = {
  '--art-dome-w': '168px',
  '--art-dome-h': '176px'
}

/** 圆桌统领: Artoria in her dome; the bay's front-desk endpoint is which knight's model drives her. */
export function AgentModeLeadDome({
  frontDesk,
  onChange
}: {
  frontDesk: AgentModeEndpoint
  onChange: (next: AgentModeEndpoint) => void
}): React.JSX.Element {
  const t = useTranslate()
  const decorations = useAnimeDecorations()
  const fieldId = useId()
  const bust = decorations ? artoriaPortrait : undefined
  const launchHint = agentModeLaunchHint(frontDesk, t)
  const modelsByAgent = useAgentModeModelCatalog([frontDesk.agent])
  const liveModels = modelsByAgent[frontDesk.agent] ?? []
  const ultracodeEnabled = frontDesk.ultracode !== false
  return (
    <div data-art-lead="">
      <i aria-hidden data-art-lead-link="" />
      <figure className="art-dome" data-agent="artoria" style={DOME_STYLE}>
        {bust ? (
          <img src={bust} alt="" draggable={false} decoding="async" className="art-dome__art" />
        ) : (
          <span aria-hidden data-art-dome-empty="" />
        )}
      </figure>
      <div data-art-lead-name="">
        Artoria
        <small>{t('artoria.wp4.lead.subtitle', 'Agent team lead · the one you talk to')}</small>
      </div>
      <div data-art-lead-field="">
        <label htmlFor={`${fieldId}-agent`}>
          {t('artoria.wp4.lead.drivenBy', 'Which agent’s model drives her')}
        </label>
        <Select
          value={frontDesk.agent}
          onValueChange={(agent) =>
            onChange({
              ...frontDesk,
              agent,
              model: agent === frontDesk.agent ? frontDesk.model : ''
            })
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
      <div data-art-lead-field="">
        <label htmlFor={`${fieldId}-model`}>
          {t('settings.agentModes.frontDesk.model', 'Sub-model ID (optional)')}
        </label>
        {liveModels.length > 0 ? (
          <Select
            value={frontDesk.model.trim() || '__default__'}
            onValueChange={(value) =>
              onChange({ ...frontDesk, model: value === '__default__' ? '' : value })
            }
          >
            <SelectTrigger size="sm" className="mb-1.5 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__default__">
                {t('dutyDesk.modeFormation.defaultModel', '默认子模型 (Auto)')}
              </SelectItem>
              {frontDesk.model.trim() &&
              !liveModels.some((item) => item.id === frontDesk.model.trim()) ? (
                <SelectItem value={frontDesk.model.trim()}>{frontDesk.model.trim()}</SelectItem>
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
          id={`${fieldId}-model`}
          value={frontDesk.model}
          onCommit={(model) => onChange({ ...frontDesk, model })}
          placeholder={t(
            'settings.agentModes.frontDesk.modelPlaceholder',
            'e.g. gemini-4-neon / claude-opus-5-6 / gpt-6.3-astra'
          )}
          variant="code"
          className="h-8"
        />
      </div>
      <div data-art-lead-field="">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`${fieldId}-ultracode`}>
            {t('settings.agentModes.endpoint.ultracode', 'Ultracode mode')}
          </label>
          <Switch
            id={`${fieldId}-ultracode`}
            checked={ultracodeEnabled}
            onCheckedChange={(ultracode) => onChange({ ...frontDesk, ultracode })}
          />
        </div>
      </div>
      <div data-art-lead-field="">
        <span id={`${fieldId}-effort`}>
          {t('settings.agentModes.frontDesk.effort', 'Thinking effort')}
        </span>
        <SettingsSegmentedControl
          ariaLabelledBy={`${fieldId}-effort`}
          value={frontDesk.effort}
          onChange={(effort) => onChange({ ...frontDesk, effort })}
          size="sm"
          equalWidth
          wrap
          options={AGENT_MODE_EFFORT_LEVELS.map((effort) => ({
            value: effort,
            label: agentModeEffortShortLabel(effort, t),
            ariaLabel: agentModeEffortLabel(effort, t)
          }))}
        />
      </div>
      {launchHint ? (
        <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground">{launchHint}</p>
      ) : null}
    </div>
  )
}
