import { describe, expect, it } from 'vitest'
import { createDefaultAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-presets'
import type { AgentModesGlobalSettings } from '../../../../shared/agent-modes/agent-mode-types'
import { launchableModeAgents } from '../../../../shared/agent-modes/agent-mode-launchable-agents'
import {
  resolveModeEndpointForWorkerAgent,
  resolveWorkspaceAgentModeInstructions,
  resolveWorkspaceAgentModeProtocol
} from './workspace-agent-mode-instructions'

const REPOS = [
  { id: 'f0fa1367-8f2f-4160-b226-de1c35ee3a92', path: 'C:\\work\\auto-research' },
  { id: 'unbound-repo', path: 'C:\\work\\other' }
] as const

function settingsWithBinding(): AgentModesGlobalSettings {
  return {
    agentModes: createDefaultAgentModesSettings(),
    agentModeProjectBindings: {
      'f0fa1367-8f2f-4160-b226-de1c35ee3a92': 'research'
    }
  }
}

describe('resolveWorkspaceAgentModeInstructions', () => {
  it('returns the Research Mode system prompt for a bound folder-workspace ID', () => {
    const prompt = resolveWorkspaceAgentModeInstructions({
      record: {
        provider: 'antigravity',
        location: {
          executionHostId: 'local',
          wslDistro: null,
          workspaceId:
            'f0fa1367-8f2f-4160-b226-de1c35ee3a92::C:\\work\\auto-research::workspace:16377f36-a044-4134-b817-e79b6af7f3ff',
          workspaceKind: 'git-worktree'
        }
      },
      launchDirectory: 'C:\\work\\auto-research',
      settings: settingsWithBinding(),
      repos: REPOS,
      isBotHome: false,
      isWorkerChat: false,
      hostPlatform: 'win32'
    })

    expect(prompt).not.toBeNull()
    expect(prompt).toContain('Research Mode')
    expect(prompt).toContain('Strict Adherence')
    expect(prompt).toContain('Permission Scope: `read-only`')
    expect(prompt).toContain('orca orchestration worker-start --worktree current --agent claude')
    expect(prompt).not.toContain('## Start')
  })

  it('falls back to matching launchDirectory against repos when workspaceId lacks a repoId prefix', () => {
    const prompt = resolveWorkspaceAgentModeInstructions({
      record: {
        provider: 'claude',
        location: {
          executionHostId: 'local',
          wslDistro: null,
          workspaceId: 'detached-folder',
          workspaceKind: 'folder'
        }
      },
      launchDirectory: 'c:/work/auto-research/',
      settings: settingsWithBinding(),
      repos: REPOS,
      isBotHome: false,
      isWorkerChat: false,
      hostPlatform: 'win32'
    })

    expect(prompt).not.toBeNull()
    expect(prompt).toContain('Research Mode')
    expect(prompt).toContain('Strict Adherence')
  })

  it('enforces the active bay, built-in or custom, even when a project is not explicitly bound yet', () => {
    const settings = settingsWithBinding()
    const unboundPrompt = resolveWorkspaceAgentModeInstructions({
      record: {
        provider: 'antigravity',
        location: {
          executionHostId: 'local',
          wslDistro: null,
          workspaceId: 'unbound-repo::C:\\work\\other',
          workspaceKind: 'git-worktree'
        }
      },
      launchDirectory: 'C:\\work\\other',
      settings,
      repos: REPOS,
      isBotHome: false,
      isWorkerChat: false,
      hostPlatform: 'win32'
    })

    expect(unboundPrompt).toContain('Research Mode')

    const customActiveOnly = {
      agentModes: {
        activeModeId: 'custom-other',
        modes: [
          ...settings.agentModes!.modes,
          {
            ...settings.agentModes!.modes[0]!,
            id: 'custom-other',
            name: 'Custom Protein Team',
            kind: 'custom' as const,
            builtIn: false
          }
        ]
      },
      agentModeProjectBindings: {}
    }
    expect(
      resolveWorkspaceAgentModeInstructions({
        record: {
          provider: 'antigravity',
          location: {
            executionHostId: 'local',
            wslDistro: null,
            workspaceId: 'unbound-repo::C:\\work\\other',
            workspaceKind: 'git-worktree'
          }
        },
        launchDirectory: 'C:\\work\\other',
        settings: customActiveOnly,
        repos: REPOS,
        isBotHome: false,
        isWorkerChat: false,
        hostPlatform: 'win32'
      })
    ).toContain('Custom Protein Team [custom]')
  })

  it('never seeds one route model into an unflagged worker when routes on that agent disagree', () => {
    const research = createDefaultAgentModesSettings().modes[0]!
    // Research routes Claude to both `opus` (survey) and `fable` (ideation).
    expect(resolveModeEndpointForWorkerAgent(research, 'claude')).toMatchObject({
      agent: 'claude',
      model: '',
      effort: 'xhigh',
      ultracode: true
    })
    expect(resolveModeEndpointForWorkerAgent(research, 'codex').agent).toBe('codex')
    const sameModel = {
      ...research,
      routes: research.routes.map((route) =>
        route.endpoint.agent === 'claude'
          ? { ...route, endpoint: { ...route.endpoint, model: 'opus' } }
          : route
      )
    }
    expect(resolveModeEndpointForWorkerAgent(sameModel, 'claude').model).toBe('opus')

    const splitClaude = {
      ...research,
      routes: research.routes.map((route) =>
        route.id === 'frontier-research'
          ? {
              ...route,
              endpoint: {
                agent: 'claude',
                model: 'claude-opus-5-6',
                effort: 'xhigh' as const,
                ultracode: true
              }
            }
          : route.id === 'idea-generation'
            ? {
                ...route,
                endpoint: {
                  agent: 'claude',
                  model: 'claude-fable-5-2',
                  effort: 'high' as const,
                  ultracode: false
                }
              }
            : route
      )
    }
    expect(
      resolveModeEndpointForWorkerAgent(splitClaude, 'claude', 'claude-fable-5-2')
    ).toMatchObject({
      agent: 'claude',
      model: 'claude-fable-5-2',
      effort: 'high',
      ultracode: false
    })
    expect(
      resolveModeEndpointForWorkerAgent(splitClaude, 'claude', 'claude-opus-5-6')
    ).toMatchObject({
      agent: 'claude',
      model: 'claude-opus-5-6',
      effort: 'xhigh',
      ultracode: true
    })
  })

  it('compiles a turned-off primary agent to its route fallback', () => {
    const input = {
      record: {
        provider: 'antigravity' as const,
        location: {
          executionHostId: 'local' as const,
          wslDistro: null,
          workspaceId: 'f0fa1367-8f2f-4160-b226-de1c35ee3a92::C:\\work\\auto-research',
          workspaceKind: 'git-worktree' as const
        }
      },
      launchDirectory: 'C:\\work\\auto-research',
      settings: settingsWithBinding(),
      repos: REPOS,
      isBotHome: false,
      isWorkerChat: false,
      hostPlatform: 'win32' as const
    }
    const allOn = resolveWorkspaceAgentModeInstructions({
      ...input,
      installedAgents: launchableModeAgents([])
    })
    expect(allOn).toContain('worker-start --worktree current --agent codex')
    const codexOff = resolveWorkspaceAgentModeInstructions({
      ...input,
      installedAgents: launchableModeAgents(['codex'])
    })
    expect(codexOff).not.toContain('--agent codex')
    expect(codexOff).toContain('auto-fallback from unavailable `codex`')
  })

  it('produces a deterministic instructionsKey that changes when a route agent changes', () => {
    const baseSettings = settingsWithBinding()
    const input = {
      record: {
        provider: 'antigravity' as const,
        location: {
          executionHostId: 'local' as const,
          wslDistro: null,
          workspaceId: 'f0fa1367-8f2f-4160-b226-de1c35ee3a92::C:\\work\\auto-research',
          workspaceKind: 'git-worktree' as const
        }
      },
      launchDirectory: 'C:\\work\\auto-research',
      settings: baseSettings,
      repos: REPOS,
      isBotHome: false,
      isWorkerChat: false,
      hostPlatform: 'win32' as const
    }

    const first = resolveWorkspaceAgentModeProtocol(input)
    expect(first?.instructionsKey).toMatch(/^agent-mode:[0-9a-f]{16}$/)

    const updatedSettings: AgentModesGlobalSettings = {
      ...baseSettings,
      agentModes: {
        activeModeId: 'research',
        modes: baseSettings.agentModes!.modes.map((m) =>
          m.id === 'research'
            ? {
                ...m,
                routes: m.routes.map((r) =>
                  r.id === 'anti-trap-audit'
                    ? { ...r, endpoint: { ...r.endpoint, agent: 'gemini' } }
                    : r
                )
              }
            : m
        )
      }
    }
    const second = resolveWorkspaceAgentModeProtocol({ ...input, settings: updatedSettings })
    expect(second?.instructionsKey).toMatch(/^agent-mode:[0-9a-f]{16}$/)
    expect(second?.instructionsKey).not.toBe(first?.instructionsKey)
  })

  it('returns null for bot homes and worker chats', () => {
    const baseInput = {
      record: {
        provider: 'antigravity' as const,
        location: {
          executionHostId: 'local' as const,
          wslDistro: null,
          workspaceId: 'f0fa1367-8f2f-4160-b226-de1c35ee3a92::C:\\work\\auto-research',
          workspaceKind: 'git-worktree' as const
        }
      },
      launchDirectory: 'C:\\work\\auto-research',
      settings: settingsWithBinding(),
      repos: REPOS,
      hostPlatform: 'win32' as const
    }

    expect(
      resolveWorkspaceAgentModeInstructions({ ...baseInput, isBotHome: true, isWorkerChat: false })
    ).toBeNull()
    expect(
      resolveWorkspaceAgentModeInstructions({ ...baseInput, isBotHome: false, isWorkerChat: true })
    ).toBeNull()
  })
})
