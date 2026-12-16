import type React from 'react'
import { useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { ModeAiAssistBar } from '@/components/agent-modes/ModeAiAssistBar'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { AgentModeFormationTable } from './AgentModeFormationTable'
import type {
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'

type AgentModeRoutingSectionProps = {
  mode: AgentModeProfile
  onUpdateRoutes: (routes: AgentModeRouteRule[]) => void
  /** Bay-level actions (copy, reset or delete) shown before 添加规则. */
  actions?: React.ReactNode
}

export function AgentModeRoutingSection({
  mode,
  onUpdateRoutes,
  actions
}: AgentModeRoutingSectionProps): React.JSX.Element {
  const t = useTranslate()
  const [aiAssistOpen, setAiAssistOpen] = useState(false)

  const handleAddRule = () => {
    const nextRule: AgentModeRouteRule = {
      id: `route-${Date.now().toString(36)}`,
      label: t('settings.agentModes.route.newLabel', 'Custom Specialist Route'),
      when: '',
      endpoint: { agent: 'gemini', model: '', effort: 'medium' },
      fallback: { agent: 'gemini', model: '', effort: 'medium' },
      permissionScope: 'workspace-write',
      instructions: '',
      enabled: true
    }
    onUpdateRoutes([...mode.routes, nextRule])
  }

  return (
    <section data-art-formation-section="">
      <div data-art-section-head="">
        <h3>{t('artoria.wp4.formation.title', 'Agent team formation')}</h3>
        <p>
          {t(
            'artoria.wp4.formation.note',
            'Artoria dispatches an agent by scene, matching top to bottom'
          )}
        </p>
        {actions}
        <Button
          type="button"
          size="xs"
          variant="outline"
          data-mode-ai-toggle=""
          aria-expanded={aiAssistOpen}
          onClick={() => setAiAssistOpen((open) => !open)}
        >
          <Sparkles className="size-3.5" />
          {t('settings.agentModes.aiAssist', 'Tune with AI')}
        </Button>
        <Button type="button" size="xs" variant="cta" onClick={handleAddRule}>
          <Plus className="size-3.5" />
          {t('settings.agentModes.routes.add', 'Add rule')}
        </Button>
      </div>
      {aiAssistOpen ? (
        <ModeAiAssistBar
          key={mode.id}
          mode={mode}
          variant="settings"
          onClose={() => setAiAssistOpen(false)}
        />
      ) : null}
      <AgentModeFormationTable routes={mode.routes} onUpdateRoutes={onUpdateRoutes} />
    </section>
  )
}
