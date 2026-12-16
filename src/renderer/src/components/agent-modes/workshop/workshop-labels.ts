import type { Translate } from '@/i18n/use-translate'
import type { AgentModeGuardrails } from '../../../../../shared/agent-modes/agent-mode-types'

// Reuses the Settings guardrail labels so both surfaces name a rule the same way.
export function workshopGuardrailLabel(key: keyof AgentModeGuardrails, t: Translate): string {
  switch (key) {
    case 'singleFrontDeskOnly':
      return t('settings.agentModes.guardrails.singleFrontDesk', 'Single Front-Desk interaction')
    case 'blockIdeatorCoreCodeEdits':
      return t(
        'settings.agentModes.guardrails.blockIdeator',
        'Keep ideation model out of core code'
      )
    case 'failFastResearchCode':
      return t('settings.agentModes.guardrails.failFast', 'Fail-fast research code')
    case 'requireSpecApprovalBeforeCode':
      return t(
        'settings.agentModes.guardrails.specApproval',
        'Require Spec confirmation before coding'
      )
    case 'independentAuditBeforeRun':
      return t(
        'settings.agentModes.guardrails.auditBeforeRun',
        'Independent anti-trap audit before long runs'
      )
    case 'interactiveMotionPreviewLoop':
      return t(
        'settings.agentModes.guardrails.motionLoop',
        'Interactive frontend motion preview loop'
      )
  }
}

export function workshopGuardrailDescription(key: keyof AgentModeGuardrails, t: Translate): string {
  switch (key) {
    case 'singleFrontDeskOnly':
      return t(
        'settings.agentModes.guardrails.singleFrontDeskDesc',
        'Keep all worker reports and technical logs translated into plain language by your Front-Desk agent.'
      )
    case 'blockIdeatorCoreCodeEdits':
      return t(
        'settings.agentModes.guardrails.blockIdeatorDesc',
        'Restrict ideation/research workers to read-only inspection, .research/ notes, or figure scripts.'
      )
    case 'failFastResearchCode':
      return t(
        'settings.agentModes.guardrails.failFastDesc',
        'Forbid silent try/except swallowing, dummy tensor fallbacks, and unnecessary security boilerplate in experiments.'
      )
    case 'requireSpecApprovalBeforeCode':
      return t(
        'settings.agentModes.guardrails.specApprovalDesc',
        'Front-Desk presents an unambiguous engineering spec before dispatching coding workers.'
      )
    case 'independentAuditBeforeRun':
      return t(
        'settings.agentModes.guardrails.auditBeforeRunDesc',
        'Audit git diff in a separate clean session for data leakage, detached gradients, or fake metrics.'
      )
    case 'interactiveMotionPreviewLoop':
      return t(
        'settings.agentModes.guardrails.motionLoopDesc',
        'Ask preferences, build 3-4 interactive style cards in .orca/motion-preview.html, and lock tokens before UI coding.'
      )
  }
}

export function workshopCheckInLabel(minutes: number, t: Translate): string {
  return minutes === 0
    ? t('customBayWorkshop.checkIn.off', 'Off')
    : t('customBayWorkshop.checkIn.every', 'Every {{n}} min', { n: minutes })
}
