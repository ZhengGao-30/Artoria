import { describe, expect, it } from 'vitest'
import { brandAppName } from '../brand/brand-config'
import { checkAgentLaunchModelPreferences } from '../agent-launch/choices/agent-launch-model-preferences'
import { isTuiAgent } from '../agent-launch/catalog/tui-agent-config'
import {
  compileAgentModePrompt,
  describeEndpointLaunchPreferences,
  effectiveStructuredEndpointOptions,
  formatWorkerStartCommand
} from './agent-mode-routing-compiler'
import { createDefaultAgentModesSettings } from './agent-mode-presets'
import { AGENT_MODE_EFFORT_LEVELS } from './agent-mode-types'

function flag(command: string, name: string): string | undefined {
  return command.match(new RegExp(`--${name} (\\S+)`))?.[1]
}

describe('formatWorkerStartCommand', () => {
  it('only emits --model/--effort pairs the CLI accepts', () => {
    for (const agent of ['claude', 'codex', 'gemini', 'opencode', 'pi', 'dsh']) {
      for (const model of ['', 'gpt-5.5', 'claude-opus-4-1', 'bad model; rm -rf']) {
        for (const effort of AGENT_MODE_EFFORT_LEVELS) {
          const command = formatWorkerStartCommand(
            { agent, model, effort },
            { hostPlatform: 'win32' }
          )
          const emittedModel = flag(command, 'model')
          const emittedEffort = flag(command, 'effort')
          if (!emittedModel) {
            expect(emittedEffort).toBeUndefined()
            continue
          }
          if (!isTuiAgent(agent)) {
            throw new Error(`emitted --model for non-agent ${agent}`)
          }
          const check = checkAgentLaunchModelPreferences({
            agent,
            surface: 'terminal',
            model: emittedModel,
            ...(emittedEffort ? { effort: emittedEffort } : {})
          })
          expect('refusal' in check).toBe(false)
        }
      }
    }
  })

  it('emits --model for Gemini when a model is set and reports cli-model-only with effort', () => {
    const endpoint = { agent: 'gemini', model: 'gemini-2.5-pro', effort: 'high' } as const
    const command = formatWorkerStartCommand(endpoint, { hostPlatform: 'win32' })
    expect(command).toContain('--model gemini-2.5-pro')
    expect(command).not.toContain('--effort')
    expect(describeEndpointLaunchPreferences(endpoint)).toEqual({
      accepted: { model: 'gemini-2.5-pro' },
      mode: 'cli-model-only'
    })
  })

  it('emits --model and --effort for Claude when both are configured', () => {
    const endpoint = { agent: 'claude', model: 'opus', effort: 'high' } as const
    const command = formatWorkerStartCommand(endpoint, { hostPlatform: 'win32' })
    expect(command).toContain('--model opus --effort high')
    expect(describeEndpointLaunchPreferences(endpoint)).toEqual({
      accepted: { model: 'opus', effort: 'high' },
      mode: 'cli-full'
    })
  })

  it('reports effort-spec-only when model is empty and chat-only for dsh without invalid --surface flags', () => {
    expect(
      describeEndpointLaunchPreferences({ agent: 'claude', model: '', effort: 'high' })
    ).toEqual({
      accepted: {},
      mode: 'effort-spec-only'
    })

    const dshEndpoint = { agent: 'dsh', model: 'deepseek-reasoner', effort: 'high' } as const
    const dshCmd = formatWorkerStartCommand(dshEndpoint, { hostPlatform: 'win32' })
    expect(dshCmd).not.toContain('--surface')
    expect(describeEndpointLaunchPreferences(dshEndpoint)).toEqual({
      accepted: {},
      mode: 'chat-only'
    })
  })

  it('uses the POSIX launcher off Windows and never names a nonexistent --environment flag', () => {
    const command = formatWorkerStartCommand({ agent: 'claude', model: '', effort: 'high' })
    expect(command.startsWith('"${ORCA_CLI_COMMAND:-orca}" orchestration worker-start')).toBe(true)
    expect(command).not.toContain('--environment')
  })

  it('compiles strict adherence system prompts with --worktree current, ultracode, and auto-report rules', () => {
    const research = createDefaultAgentModesSettings().modes[0]!
    const prompt = compileAgentModePrompt(research, {
      systemPrompt: true,
      hostPlatform: 'win32'
    })
    expect(prompt).toContain('Strict Adherence')
    expect(prompt).toContain('Real Delegation')
    expect(prompt).toContain('Hard Model Lock')
    expect(prompt).toContain(`Workbench Identity: You are operating inside **${brandAppName()}**`)
    expect(prompt).toContain('ultracode: `on`')
    expect(prompt).toContain('Auto-Report Back')
    expect(prompt).toContain('Periodic Progress Review')
    expect(prompt).toContain(
      'orca orchestration worker-start --worktree current --agent claude --model opus --effort xhigh'
    )
    expect(prompt).toContain(
      'orca orchestration worker-start --worktree current --agent claude --model fable --effort xhigh'
    )
    expect(prompt).toContain('leave `--account` off')
    expect(prompt).not.toContain('## Start')
  })

  it('derives structured endpoint options with claude ultracode and antigravity xhigh', () => {
    expect(
      effectiveStructuredEndpointOptions({
        agent: 'claude',
        model: 'opus',
        effort: 'xhigh',
        ultracode: true
      })
    ).toEqual({ model: 'opus', effort: 'ultracode' })
    expect(
      effectiveStructuredEndpointOptions({
        agent: 'claude',
        model: '',
        effort: 'xhigh',
        ultracode: true
      })
    ).toEqual({ effort: 'ultracode' })
    expect(
      effectiveStructuredEndpointOptions({
        agent: 'antigravity',
        model: 'gemini-4-neon',
        effort: 'xhigh',
        ultracode: true
      })
    ).toEqual({ model: 'gemini-4-neon', effort: 'xhigh' })
    expect(
      effectiveStructuredEndpointOptions({
        agent: 'gemini',
        model: 'gemini-2.5-pro',
        effort: 'xhigh',
        ultracode: true
      })
    ).toEqual({ model: 'gemini-2.5-pro' })

    const agyCmd = formatWorkerStartCommand(
      { agent: 'antigravity', model: 'gemini-4-neon', effort: 'xhigh', ultracode: true },
      { hostPlatform: 'win32' }
    )
    expect(agyCmd).toContain('--model gemini-4-neon --effort xhigh')
    expect(agyCmd).not.toContain('ultracode')
  })
})
