import { useId } from 'react'
import { Switch } from '@/components/ui/switch'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentModeGuardrails } from '../../../../../shared/agent-modes/agent-mode-types'
import { WORKSHOP_GUARDRAIL_KEYS } from './workshop-draft'
import { workshopGuardrailDescription, workshopGuardrailLabel } from './workshop-labels'

export function WorkshopGuardrailsEditor({
  guardrails,
  onChange
}: {
  guardrails: AgentModeGuardrails
  onChange: (next: AgentModeGuardrails) => void
}): React.JSX.Element {
  const t = useTranslate()
  const fieldId = useId()
  return (
    <div className="cbw-guardrails">
      {WORKSHOP_GUARDRAIL_KEYS.map((key) => (
        <div key={key} className="cbw-guardrail">
          <div className="cbw-guardrail-text">
            <label htmlFor={`${fieldId}-${key}`}>{workshopGuardrailLabel(key, t)}</label>
            <p>{workshopGuardrailDescription(key, t)}</p>
          </div>
          <Switch
            id={`${fieldId}-${key}`}
            checked={guardrails[key]}
            onCheckedChange={(checked) => onChange({ ...guardrails, [key]: checked })}
          />
        </div>
      ))}
    </div>
  )
}
