import { useId, useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate } from '@/i18n/use-translate'
import { AgentModeKnightAvatar } from '@/components/settings/agent-modes/agent-mode-knights'
import {
  AGENT_MODE_ARCHITECT_ADVISOR_AGENTS,
  isAgentModeArchitectAdvisorAgent,
  type AgentModeArchitectAdvisorAgent
} from '../../../../../shared/agent-modes/agent-mode-architect-types'
import type { WorkshopArchitectChat } from './use-workshop-architect-chat'
import type { WorkshopDraftState } from './use-workshop-draft'
import { WorkshopBlueprint } from './WorkshopBlueprint'
import { WorkshopChatPane } from './WorkshopChatPane'

const ADVISOR_LABELS: Record<AgentModeArchitectAdvisorAgent, string> = {
  antigravity: 'Antigravity',
  claude: 'Claude'
}

type WorkshopAiPaneProps = {
  workshop: WorkshopDraftState
  chat: WorkshopArchitectChat
  advisor: AgentModeArchitectAdvisorAgent
  onAdvisorChange: (advisor: AgentModeArchitectAdvisorAgent) => void
  /** The project the team can be bound to; null hides the binding choice. */
  currentProjectId: string | null
  onConfirm: (bindProjectId: string | null) => void
}

/** ✨ AI 对话共建: chat on the left, the live blueprint on the right, one confirm to save. */
export function WorkshopAiPane({
  workshop,
  chat,
  advisor,
  onAdvisorChange,
  currentProjectId,
  onConfirm
}: WorkshopAiPaneProps): React.JSX.Element {
  const t = useTranslate()
  const fieldId = useId()
  const [bindProject, setBindProject] = useState(false)

  const resetConversation = (): void => {
    chat.clear()
    workshop.resetDraft()
  }

  return (
    <>
      <div className="cbw-trust-bar">
        <span className="cbw-trust-pill">
          {t(
            'customBayWorkshop.ai.trust',
            '🔒 Zero-tool text-only sandbox · drafts team roles only, never touches code or your system'
          )}
        </span>
        <div className="cbw-trust-actions">
          <label htmlFor={`${fieldId}-advisor`} className="cbw-field-label">
            {t('customBayWorkshop.ai.advisor', 'Advisor')}
          </label>
          <Select
            value={advisor}
            onValueChange={(value) => {
              if (isAgentModeArchitectAdvisorAgent(value)) {
                onAdvisorChange(value)
              }
            }}
          >
            <SelectTrigger id={`${fieldId}-advisor`} size="xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AGENT_MODE_ARCHITECT_ADVISOR_AGENTS.map((agent) => (
                <SelectItem key={agent} value={agent}>
                  <AgentModeKnightAvatar agent={agent} size={16} />
                  {ADVISOR_LABELS[agent]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" variant="ghost" size="xs" onClick={resetConversation}>
            <RotateCcw />
            {t('customBayWorkshop.ai.reset', 'Reset conversation')}
          </Button>
        </div>
      </div>
      <div className="cbw-split scrollbar-sleek">
        <section className="cbw-pane" data-pane="chat">
          <WorkshopChatPane chat={chat} editing={workshop.editing} />
        </section>
        <section
          className="cbw-pane cbw-pane-scroll scrollbar-sleek"
          data-pane="blueprint"
          aria-label={t('customBayWorkshop.blueprint.label', 'Team blueprint')}
        >
          <WorkshopBlueprint
            draft={workshop.draft}
            lastDiff={workshop.lastDiff}
            revision={workshop.revision}
          />
        </section>
      </div>
      <footer className="cbw-footer">
        {currentProjectId ? (
          <div className="cbw-footer-start">
            <Checkbox
              id={`${fieldId}-bind`}
              checked={bindProject}
              onCheckedChange={(checked) => setBindProject(checked === true)}
            />
            <Label htmlFor={`${fieldId}-bind`} variant="dialog">
              {t('customBayWorkshop.ai.bindProject', 'Also bind to the current project')}
            </Label>
          </div>
        ) : null}
        <Button
          type="button"
          disabled={!workshop.draft || chat.pending}
          onClick={() => onConfirm(bindProject ? currentProjectId : null)}
        >
          <Check />
          {t('customBayWorkshop.ai.confirm', 'Create and activate team')}
        </Button>
      </footer>
    </>
  )
}
