import { brandAppName } from '../../../shared/brand/brand-config'
import { RESEARCH_MODE_ID } from '../../../shared/agent-modes/agent-mode-ids'
import { compileAgentModePrompt } from '../../../shared/agent-modes/agent-mode-routing-compiler'
import { normalizeAgentModesSettings } from '../../../shared/agent-modes/agent-mode-settings-normalizer'

/** Compiled from the host's current mode settings when a bot is made, not when this module loads. */
export function skill(agentModes: unknown): string {
  const researchMode = normalizeAgentModesSettings(agentModes).modes.find(
    (mode) => mode.id === RESEARCH_MODE_ID
  )
  return `---
name: research-mode-orchestrator
description: Run ${brandAppName()} Research Mode as a single Gemini front-desk coordinator delegating ideation/aesthetics to Claude and fail-fast coding/audits to configured models.
---

${researchMode ? compileAgentModePrompt(researchMode, { hostPlatform: process.platform, standing: true }) : ''}

## Artifact Handoff Layout
- Keep research artifacts organized under \`.research/<topic>/\`:
  - \`01-ideas.md\`: Claude hypotheses, literature notes, ablation plans
  - \`02-spec.md\`: Gemini unambiguous engineering specification for the coder
  - \`03-impl-report.md\`: Coder implementation & smoke-test evidence
  - \`04-audit.md\`: Independent anti-trap audit findings before GPU runs
  - \`05-analysis.md\`: Gemini plain-language analysis and paper/LaTeX draft
`
}
