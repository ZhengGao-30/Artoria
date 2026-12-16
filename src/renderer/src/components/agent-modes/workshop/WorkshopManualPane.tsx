import { Check, Copy, FilePlus2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../shared/agent-modes/agent-mode-ids'
import type { AgentModeArchitectAdvisorAgent } from '../../../../../shared/agent-modes/agent-mode-architect-types'
import type { WorkshopDraftState } from './use-workshop-draft'
import { createBlankDraft, createCopyDraft } from './workshop-draft'
import { WorkshopManualForm } from './WorkshopManualForm'

type WorkshopManualPaneProps = {
  workshop: WorkshopDraftState
  advisor: AgentModeArchitectAdvisorAgent
  availableAgents: readonly string[]
  locale: string
  onSave: () => void
}

function QuickStartBar({
  onPick
}: {
  onPick: (pick: 'blank' | 'research' | 'engineering') => void
}) {
  const t = useTranslate()
  return (
    <div className="cbw-quick-start cbw-reveal">
      <p className="cbw-quick-start-title">
        {t('customBayWorkshop.manual.quickStartTitle', 'Start from')}
      </p>
      <div className="cbw-quick-start-actions">
        <Button type="button" variant="outline" size="sm" onClick={() => onPick('blank')}>
          <FilePlus2 />
          {t('customBayWorkshop.manual.blank', 'Blank team')}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onPick('research')}>
          <Copy />
          {t('customBayWorkshop.manual.copyResearch', 'Copy the Research bay')}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onPick('engineering')}>
          <Copy />
          {t('customBayWorkshop.manual.copyEngineering', 'Copy the Engineering bay')}
        </Button>
      </div>
      <p className="cbw-bp-muted">
        {t(
          'customBayWorkshop.manual.quickStartHint',
          'Or draft one with AI first; switching tabs keeps the same draft.'
        )}
      </p>
    </div>
  )
}

/** 🛠️ 手动编排: a quick start while there is no draft, then the full form and its save. */
export function WorkshopManualPane({
  workshop,
  advisor,
  availableAgents,
  locale,
  onSave
}: WorkshopManualPaneProps): React.JSX.Element {
  const t = useTranslate()
  const { draft } = workshop

  const pick = (choice: 'blank' | 'research' | 'engineering'): void => {
    const next =
      choice === 'blank'
        ? createBlankDraft()
        : choice === 'research'
          ? createCopyDraft(
              RESEARCH_MODE_ID,
              t('customBayWorkshop.manual.researchCopyName', 'Research copy')
            )
          : createCopyDraft(
              ENGINEERING_MODE_ID,
              t('customBayWorkshop.manual.engineeringCopyName', 'Engineering copy')
            )
    if (next) {
      workshop.replaceDraft(next)
    }
  }

  return (
    <>
      <div className="cbw-body cbw-pane-scroll scrollbar-sleek">
        {draft ? (
          <WorkshopManualForm
            key={workshop.revision}
            draft={draft}
            editDraft={workshop.editDraft}
            advisor={advisor}
            availableAgents={availableAgents}
            locale={locale}
          />
        ) : (
          <QuickStartBar onPick={pick} />
        )}
      </div>
      <footer className="cbw-footer">
        <Button type="button" disabled={!draft} onClick={onSave}>
          <Check />
          {workshop.editing
            ? t('customBayWorkshop.manual.saveEdit', 'Save changes')
            : t('customBayWorkshop.manual.saveNew', 'Save and activate team')}
        </Button>
      </footer>
    </>
  )
}
