import { brandAppName } from '../../../shared/brand/brand-config'
import { ENGINEERING_MODE_ID } from '../../../shared/agent-modes/agent-mode-ids'
import { compileAgentModePrompt } from '../../../shared/agent-modes/agent-mode-routing-compiler'
import { normalizeAgentModesSettings } from '../../../shared/agent-modes/agent-mode-settings-normalizer'

/** Compiled from the host's current mode settings when a bot is made, not when this module loads. */
export function skill(agentModes: unknown): string {
  const engineeringMode = normalizeAgentModesSettings(agentModes).modes.find(
    (mode) => mode.id === ENGINEERING_MODE_ID
  )
  return `---
name: engineering-mode-orchestrator
description: Run ${brandAppName()} Engineering Mode with Gemini as the sole user front-desk, Claude handling full-stack coding, and an interactive frontend motion sampler loop.
---

${engineeringMode ? compileAgentModePrompt(engineeringMode, { hostPlatform: process.platform, standing: true }) : ''}

## Frontend Motion Sampler Loop
1. Ask 2-3 concise preference questions about brand tone and motion restraint.
2. Have Claude generate \`.orca/motion-preview.html\` with 3-4 live interactive style cards (hover, click, stagger, transition).
3. Direct the user to preview and pick their preferred motion style tokens in ${brandAppName()} before implementing production components.
`
}
