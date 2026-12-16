import { useState } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { MotionShowcasePreviewDialog } from './MotionShowcasePreviewDialog'
import type {
  AgentModeGuardrails,
  AgentModeProfile
} from '../../../../../shared/agent-modes/agent-mode-types'

type AgentModeGuardrailsSectionProps = {
  mode: AgentModeProfile
  onUpdateGuardrails: (guardrails: AgentModeGuardrails) => void
}

export function AgentModeGuardrailsSection({
  mode,
  onUpdateGuardrails
}: AgentModeGuardrailsSectionProps): React.JSX.Element {
  const t = useTranslate()
  const [previewOpen, setPreviewOpen] = useState(false)
  const g = mode.guardrails

  const toggle = (key: keyof AgentModeGuardrails) => onUpdateGuardrails({ ...g, [key]: !g[key] })

  return (
    <>
      <SettingsGroup
        title={t('settings.agentModes.guardrails.title', 'Workflow guardrails & motion loop')}
        description={t(
          'settings.agentModes.guardrails.description',
          'Enforce front-desk isolation, research anti-trap checks, and frontend motion style confirmation.'
        )}
        action={
          <Button type="button" variant="outline" size="xs" onClick={() => setPreviewOpen(true)}>
            <Play className="size-3.5" />
            {t('settings.agentModes.guardrails.previewMotion', 'Preview motion sampler')}
          </Button>
        }
      >
        <SettingsSwitchRow
          label={t(
            'settings.agentModes.guardrails.singleFrontDesk',
            'Single Front-Desk interaction'
          )}
          description={t(
            'settings.agentModes.guardrails.singleFrontDeskDesc',
            'Keep all worker reports and technical logs translated into plain language by your Front-Desk agent.'
          )}
          checked={g.singleFrontDeskOnly}
          onChange={() => toggle('singleFrontDeskOnly')}
        />
        <SettingsSwitchRow
          label={t(
            'settings.agentModes.guardrails.blockIdeator',
            'Keep ideation model out of core code'
          )}
          description={t(
            'settings.agentModes.guardrails.blockIdeatorDesc',
            'Restrict ideation/research workers to read-only inspection, .research/ notes, or figure scripts.'
          )}
          checked={g.blockIdeatorCoreCodeEdits}
          onChange={() => toggle('blockIdeatorCoreCodeEdits')}
        />
        <SettingsSwitchRow
          label={t('settings.agentModes.guardrails.failFast', 'Fail-fast research code')}
          description={t(
            'settings.agentModes.guardrails.failFastDesc',
            'Forbid silent try/except swallowing, dummy tensor fallbacks, and unnecessary security boilerplate in experiments.'
          )}
          checked={g.failFastResearchCode}
          onChange={() => toggle('failFastResearchCode')}
        />
        <SettingsSwitchRow
          label={t(
            'settings.agentModes.guardrails.specApproval',
            'Require Spec confirmation before coding'
          )}
          description={t(
            'settings.agentModes.guardrails.specApprovalDesc',
            'Front-Desk presents an unambiguous engineering spec before dispatching coding workers.'
          )}
          checked={g.requireSpecApprovalBeforeCode}
          onChange={() => toggle('requireSpecApprovalBeforeCode')}
        />
        <SettingsSwitchRow
          label={t(
            'settings.agentModes.guardrails.auditBeforeRun',
            'Independent anti-trap audit before long runs'
          )}
          description={t(
            'settings.agentModes.guardrails.auditBeforeRunDesc',
            'Audit git diff in a separate clean session for data leakage, detached gradients, or fake metrics.'
          )}
          checked={g.independentAuditBeforeRun}
          onChange={() => toggle('independentAuditBeforeRun')}
        />
        <SettingsSwitchRow
          label={t(
            'settings.agentModes.guardrails.motionLoop',
            'Interactive frontend motion preview loop'
          )}
          description={t(
            'settings.agentModes.guardrails.motionLoopDesc',
            'Ask preferences, build 3-4 interactive style cards in .orca/motion-preview.html, and lock tokens before UI coding.'
          )}
          checked={g.interactiveMotionPreviewLoop}
          onChange={() => toggle('interactiveMotionPreviewLoop')}
        />
      </SettingsGroup>
      <MotionShowcasePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        modeName={mode.name}
      />
    </>
  )
}
