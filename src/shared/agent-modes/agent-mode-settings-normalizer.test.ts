import { describe, expect, it } from 'vitest'
import { BUILT_IN_AGENT_MODES, createDefaultAgentModesSettings } from './agent-mode-presets'
import { normalizeAgentModesSettings } from './agent-mode-settings-normalizer'
import { sanitizeAgentModesSettings, MAX_AGENT_MODES } from './agent-mode-settings-sanitizer'

function customMode(id: string, extra: Record<string, unknown> = {}) {
  return { id, name: id, kind: 'custom', routes: [], quickActions: [], ...extra }
}

describe('agent mode settings persistence', () => {
  it('falls back to the built-in presets for missing or corrupt input', () => {
    const defaults = createDefaultAgentModesSettings()
    expect(normalizeAgentModesSettings(undefined)).toEqual(defaults)
    expect(normalizeAgentModesSettings({ activeModeId: 'x', modes: 'not-array' })).toEqual(defaults)
  })

  it('keeps edits to built-ins, restores missing ones in preset order and caps the total', () => {
    const customs = Array.from({ length: 30 }, (_, i) => customMode(`custom-${i}`))
    const editedEngineering = {
      ...customMode('engineering'),
      name: 'My engineering',
      builtIn: false
    }
    const normalized = normalizeAgentModesSettings({
      activeModeId: 'custom-3',
      modes: [...customs.slice(0, 5), editedEngineering, ...customs.slice(5)]
    })
    expect(normalized.modes.map((m) => m.id).slice(0, 3)).toEqual([
      'research',
      'engineering',
      'custom-0'
    ])
    expect(normalized.modes).toHaveLength(MAX_AGENT_MODES)
    expect(normalized.modes[1]).toMatchObject({
      name: 'My engineering',
      builtIn: true,
      kind: 'engineering'
    })
    expect(normalized.activeModeId).toBe('custom-3')
  })

  it('never trusts a payload claiming to be built-in, and never aliases the presets', () => {
    const sanitized = sanitizeAgentModesSettings({
      modes: [customMode('evil', { builtIn: true, kind: 'research' })]
    })
    expect(sanitized?.modes[0]).toMatchObject({ builtIn: false, kind: 'research' })

    const normalized = normalizeAgentModesSettings(undefined)
    normalized.modes[0].routes[0].endpoint.agent = 'mutated'
    normalized.modes[0].frontDesk.agent = 'mutated'
    expect(BUILT_IN_AGENT_MODES[0].routes[0].endpoint.agent).not.toBe('mutated')
    expect(BUILT_IN_AGENT_MODES[0].frontDesk.agent).not.toBe('mutated')
  })

  it('round-trips through the sanitizer unchanged and defaults to xhigh + ultracode', () => {
    const defaults = createDefaultAgentModesSettings()
    const research = defaults.modes[0]!
    expect(research.supervisorCheckInMinutes).toBe(5)
    expect(research.routes.map((route) => route.id)).toEqual([
      'frontier-research',
      'idea-generation',
      'experiment-code',
      'aesthetics-figures',
      'anti-trap-audit'
    ])
    expect(research.routes[0]?.endpoint).toEqual({
      agent: 'claude',
      model: 'opus',
      effort: 'xhigh',
      ultracode: true
    })
    expect(research.routes[1]?.endpoint).toEqual({
      agent: 'claude',
      model: 'fable',
      effort: 'xhigh',
      ultracode: true
    })
    for (const mode of defaults.modes) {
      expect(mode.frontDesk.effort).toBe('xhigh')
      expect(mode.frontDesk.ultracode).toBe(true)
      for (const route of mode.routes) {
        expect(route.endpoint.effort).toBe('xhigh')
        expect(route.endpoint.ultracode).toBe(true)
        if (route.fallback) {
          expect(route.fallback.effort).toBe('xhigh')
          expect(route.fallback.ultracode).toBe(true)
        }
      }
    }
    const normalized = normalizeAgentModesSettings(defaults)
    expect(normalizeAgentModesSettings(sanitizeAgentModesSettings(normalized))).toEqual(normalized)
  })

  it('upgrades legacy pre-ultracode built-in endpoints to xhigh + ultracode while preserving explicit choices', () => {
    const normalized = normalizeAgentModesSettings({
      activeModeId: 'research',
      modes: [
        {
          id: 'research',
          name: 'Research Mode',
          kind: 'research',
          builtIn: true,
          frontDesk: { agent: 'gemini', model: '', effort: 'high' },
          routes: [
            {
              id: 'idea-research',
              label: 'Idea',
              when: 'brainstorm',
              endpoint: { agent: 'claude', model: '', effort: 'medium' },
              fallback: null,
              permissionScope: 'read-only',
              instructions: '',
              enabled: true
            },
            {
              id: 'explicit-low',
              label: 'Explicit',
              when: 'custom',
              endpoint: { agent: 'claude', model: 'opus', effort: 'low', ultracode: false },
              fallback: null,
              permissionScope: 'read-only',
              instructions: '',
              enabled: true
            }
          ]
        }
      ]
    })
    expect(normalized.modes[0]?.frontDesk).toEqual({
      agent: 'gemini',
      model: '',
      effort: 'xhigh',
      ultracode: true
    })
    expect(normalized.modes[0]?.routes[0]?.endpoint).toMatchObject({
      effort: 'xhigh',
      ultracode: true
    })
    expect(normalized.modes[0]?.routes[1]?.endpoint).toMatchObject({
      model: 'opus',
      effort: 'low',
      ultracode: false
    })
  })
})
