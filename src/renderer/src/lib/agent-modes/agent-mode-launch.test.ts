import { describe, expect, it } from 'vitest'
import {
  createCustomAgentMode,
  createDefaultAgentModesSettings,
  getBuiltInAgentMode
} from '../../../../shared/agent-modes/agent-mode-presets'
import type { AgentModesGlobalSettings } from '../../../../shared/agent-modes/agent-mode-types'
import {
  agentModeFrontDeskSessionOptions,
  agentModeLaunchPrompt
} from './agent-mode-launch'

describe('agent-mode-launch', () => {
  it('injects the Front-Desk protocol only for the bound mode Front-Desk agent', () => {
    const defaults = createDefaultAgentModesSettings()
    const settings: AgentModesGlobalSettings = {
      agentModes: defaults,
      agentModeProjectBindings: { 'proj-research': 'research', 'proj-eng': 'engineering' }
    }

    const antigravityPrompt = agentModeLaunchPrompt(
      settings,
      'proj-research',
      'Design an ablation',
      'win32',
      'antigravity'
    )
    expect(antigravityPrompt).toContain('Research Mode')
    expect(antigravityPrompt).toContain('Design an ablation')

    expect(
      agentModeLaunchPrompt(settings, 'proj-research', 'Inspect diff', 'win32', 'claude')
    ).toBeNull()
    expect(agentModeLaunchPrompt(settings, 'proj-eng', 'Audit PR', 'win32', 'codex')).toBeNull()
    expect(
      agentModeLaunchPrompt(settings, 'proj-unbound', 'Hello', 'win32', 'antigravity')
    ).toBeNull()
  })

  it('honors custom Front-Desk agents and passes Gemini model overrides in sessionOptions', () => {
    const base = getBuiltInAgentMode('research')!
    const custom = createCustomAgentMode(
      {
        ...base,
        frontDesk: { agent: 'gemini', model: 'gemini-2.5-pro', effort: 'high' }
      },
      'Custom Lab',
      'custom-lab'
    )
    const claudeLead = createCustomAgentMode(
      {
        ...base,
        frontDesk: { agent: 'claude', model: 'opus', effort: 'high', ultracode: false }
      },
      'Claude Lead',
      'custom-claude'
    )
    const claudeUltraLead = createCustomAgentMode(
      {
        ...base,
        frontDesk: { agent: 'claude', model: '', effort: 'xhigh', ultracode: true }
      },
      'Claude Ultra Lead',
      'custom-claude-ultra'
    )
    const antigravityLead = createCustomAgentMode(
      {
        ...base,
        frontDesk: { agent: 'antigravity', model: 'gemini-4-neon', effort: 'xhigh', ultracode: true }
      },
      'Antigravity Lead',
      'custom-agy'
    )
    const defaults = createDefaultAgentModesSettings()
    const settings: AgentModesGlobalSettings = {
      agentModes: {
        activeModeId: custom.id,
        modes: [...defaults.modes, custom, claudeLead, claudeUltraLead, antigravityLead]
      },
      agentModeProjectBindings: {
        'proj-custom-gemini': custom.id,
        'proj-custom-claude': claudeLead.id,
        'proj-custom-claude-ultra': claudeUltraLead.id,
        'proj-custom-agy': antigravityLead.id
      }
    }

    expect(agentModeLaunchPrompt(settings, 'proj-custom-gemini', '', 'win32', 'gemini')).toContain(
      'Custom Lab'
    )
    expect(agentModeLaunchPrompt(settings, 'proj-custom-claude', '', 'win32', 'claude')).toContain(
      'Claude Lead'
    )
    expect(
      agentModeLaunchPrompt(settings, 'proj-custom-claude', '', 'win32', 'gemini')
    ).toBeNull()

    expect(agentModeFrontDeskSessionOptions(settings, 'proj-custom-gemini', 'gemini')).toEqual({
      model: 'gemini-2.5-pro'
    })
    expect(agentModeFrontDeskSessionOptions(settings, 'proj-custom-gemini', 'claude')).toBeUndefined()
    expect(agentModeFrontDeskSessionOptions(settings, 'proj-custom-claude', 'claude')).toEqual({
      model: 'opus',
      effort: 'high'
    })
    expect(agentModeFrontDeskSessionOptions(settings, 'proj-custom-claude-ultra', 'claude')).toEqual({
      effort: 'ultracode'
    })
    expect(agentModeFrontDeskSessionOptions(settings, 'proj-custom-agy', 'antigravity')).toEqual({
      model: 'gemini-4-neon',
      effort: 'xhigh'
    })
  })
})
