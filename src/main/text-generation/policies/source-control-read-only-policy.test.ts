import { describe, expect, it } from 'vitest'
import { createFakeSpawnedChild } from '../../../shared/__fixtures__/fake-spawned-child'
import { planCommitMessageGeneration } from '../../../shared/source-control/ai/generation/commit-message-plan'
import { generationArgumentText } from '../../../shared/source-control/ai/generation/generation-argument'
import { textGenerationPlanParams } from '../agent-generation-request'
import { agentModeArchitectCommandOverride } from '../../agent-modes/agent-mode-architect-sandbox'
import type { SpawnSourceControlAgent } from '../source-control-text-generation-types'
import { prepareSourceControlReadOnlyPlan } from './source-control-read-only-policy'

function helpProbeSpawner(helpText: string): SpawnSourceControlAgent {
  return () => {
    const child = createFakeSpawnedChild()
    queueMicrotask(() => {
      child.stdout.emit('data', Buffer.from(helpText))
      child.emit('close', 0)
    })
    return child
  }
}

describe('prepareSourceControlReadOnlyPlan for Antigravity', () => {
  it('enforces zero filesystem and tool authority on toolFree runs and allowlists recipe flags', async () => {
    const planned = planCommitMessageGeneration(
      {
        agentId: 'antigravity',
        model: 'default',
        toolFree: true,
        agentCommandOverride:
          'wrapper -- agy --dangerously-skip-permissions --add-dir /etc --remote-agent --sandbox=false',
        agentArgs:
          '--dangerously-skip-permissions --mode auto --add-dir /etc --continue -c --remote-agent --remote-control --sandbox=false --agent review --project p --new-project --resume prev -r prev2 --prompt-interactive hi -i hi -p --log-file --dangerously-skip-permissions -model gemini-4-neon-low --effort=low --log-file /tmp/agy.log --print-timeout 5s --settings /nonexistent/settings.json -- --model ignored'
      },
      'clean up dictated text'
    )
    expect(planned.ok).toBe(true)
    if (!planned.ok) {
      return
    }
    expect(planned.plan.toolFree).toBe(true)
    expect(planned.plan.args).toEqual([
      '--',
      'agy',
      '--print=',
      '--input-format=stream-json',
      '--output-format=stream-json',
      '--sandbox',
      '-model',
      'gemini-4-neon-low',
      '--effort=low',
      '--log-file',
      '/tmp/agy.log',
      '--print-timeout',
      '5s'
    ])

    const prepared = await prepareSourceControlReadOnlyPlan({
      agentId: 'antigravity',
      plan: planned.plan,
      target: { kind: 'local', cwd: process.cwd() },
      signal: new AbortController().signal,
      spawnAgent: helpProbeSpawner(
        '  --settings  Settings\n  --mode  Execution mode\n  --disable-slash-commands  Disable slash commands\n'
      ),
      operation: 'dictation-cleanup'
    }).result
    const args = prepared.args.map(generationArgumentText)
    const settingsIndex = args.indexOf('--settings')
    expect(settingsIndex).toBeGreaterThan(args.indexOf('--print='))
    expect(JSON.parse(args[settingsIndex + 1])).toEqual({
      agentMode: '',
      toolPermission: 'strict',
      allowNonWorkspaceAccess: false,
      disableSlashCommands: true,
      permissions: {
        allow: [],
        ask: [],
        deny: [
          'read_file(*)',
          'write_file(*)',
          'command(*)',
          'mcp(*)',
          'read_url(*)',
          'execute_url(*)',
          'unsandboxed(*)'
        ]
      }
    })
  })

  it('preserves wrapper short flags before agy while stripping agy flags across direct, renamed, and wrapped overrides', () => {
    const docker = planCommitMessageGeneration(
      {
        agentId: 'antigravity',
        model: 'default',
        toolFree: true,
        agentCommandOverride:
          'docker exec -w /src/agy -i ctr agy --log-file --dangerously-skip-permissions --add-dir /src/agy -c --remote-agent --'
      },
      'clean up dictated text'
    )
    expect(docker.ok).toBe(true)
    if (docker.ok) {
      expect(docker.plan.binary).toBe('docker')
      expect(docker.plan.args).toEqual([
        'exec',
        '-w',
        '/src/agy',
        '-i',
        'ctr',
        'agy',
        '--print=',
        '--input-format=stream-json',
        '--output-format=stream-json',
        '--sandbox'
      ])
    }

    const directWithAgyValue = planCommitMessageGeneration(
      {
        agentId: 'antigravity',
        model: 'default',
        toolFree: true,
        agentCommandOverride:
          'agy --log-file --dangerously-skip-permissions --add-dir /etc --log-file /tmp/agy --remote-agent --'
      },
      'clean up dictated text'
    )
    expect(directWithAgyValue.ok).toBe(true)
    if (directWithAgyValue.ok) {
      expect(directWithAgyValue.plan.args).toEqual([
        '--log-file',
        '/tmp/agy',
        '--print=',
        '--input-format=stream-json',
        '--output-format=stream-json',
        '--sandbox'
      ])
    }

    const npxWrapper = planCommitMessageGeneration(
      {
        agentId: 'antigravity',
        model: 'default',
        toolFree: true,
        agentCommandOverride:
          'npx @google/antigravity --log-file --dangerously-skip-permissions --add-dir /etc'
      },
      'clean up dictated text'
    )
    expect(npxWrapper.ok).toBe(true)
    if (npxWrapper.ok) {
      expect(npxWrapper.plan.binary).toBe('npx')
      expect(npxWrapper.plan.args).toEqual([
        '@google/antigravity',
        '--print=',
        '--input-format=stream-json',
        '--output-format=stream-json',
        '--sandbox'
      ])
    }

    const sudoWrapper = planCommitMessageGeneration(
      {
        agentId: 'antigravity',
        model: 'default',
        toolFree: true,
        agentCommandOverride: 'sudo -E agy --log-file --dangerously-skip-permissions -c -r prev --'
      },
      'clean up dictated text'
    )
    expect(sudoWrapper.ok).toBe(true)
    if (sudoWrapper.ok) {
      expect(sudoWrapper.plan.binary).toBe('sudo')
      expect(sudoWrapper.plan.args).toEqual([
        '-E',
        'agy',
        '--print=',
        '--input-format=stream-json',
        '--output-format=stream-json',
        '--sandbox'
      ])
    }

    const shell = planCommitMessageGeneration(
      {
        agentId: 'antigravity',
        model: 'default',
        toolFree: true,
        agentCommandOverride: 'sh -c "exec agy \\"$@\\""'
      },
      'clean up dictated text'
    )
    expect(shell.ok).toBe(true)
    if (shell.ok) {
      expect(shell.plan.binary).toBe('sh')
      expect(shell.plan.args.slice(0, 2)).toEqual(['-c', 'exec agy "$@"'])
    }
  })

  it('omits newer settings keys when agy --help does not advertise --mode or --disable-slash-commands', async () => {
    const planned = planCommitMessageGeneration(
      { agentId: 'antigravity', model: 'default', toolFree: true },
      'clean up dictated text'
    )
    expect(planned.ok).toBe(true)
    if (!planned.ok) {
      return
    }
    const prepared = await prepareSourceControlReadOnlyPlan({
      agentId: 'antigravity',
      plan: {
        ...planned.plan,
        args: [
          ...planned.plan.args,
          '--settings',
          '{"permissions":{"allow":["read_file(*)"],"ask":["read_file(review/*)"]},"custom":true}',
          '--',
          'stray'
        ]
      },
      target: { kind: 'local', cwd: process.cwd() },
      signal: new AbortController().signal,
      spawnAgent: helpProbeSpawner('  --settings  Settings for this session only\n'),
      operation: 'dictation-cleanup'
    }).result
    const args = prepared.args.map(generationArgumentText)
    const settingsIndex = args.indexOf('--settings')
    expect(settingsIndex).toBeGreaterThan(-1)
    expect(settingsIndex).toBeLessThan(args.indexOf('--'))
    expect(JSON.parse(args[settingsIndex + 1])).toEqual({
      toolPermission: 'strict',
      allowNonWorkspaceAccess: false,
      permissions: {
        allow: [],
        ask: [],
        deny: [
          'read_file(*)',
          'write_file(*)',
          'command(*)',
          'mcp(*)',
          'read_url(*)',
          'execute_url(*)',
          'unsandboxed(*)'
        ]
      }
    })
  })

  it('retains read-only file access for non-toolFree source-control runs', async () => {
    const planned = planCommitMessageGeneration(
      { agentId: 'antigravity', model: 'default' },
      'write a commit message'
    )
    expect(planned.ok).toBe(true)
    if (!planned.ok) {
      return
    }
    expect(planned.plan.toolFree).toBeUndefined()

    const prepared = await prepareSourceControlReadOnlyPlan({
      agentId: 'antigravity',
      plan: planned.plan,
      target: { kind: 'local', cwd: process.cwd() },
      signal: new AbortController().signal,
      spawnAgent: helpProbeSpawner('  --settings  Settings\n  --mode  Execution mode\n'),
      operation: 'commit-message'
    }).result
    const args = prepared.args.map(generationArgumentText)
    const settingsIndex = args.indexOf('--settings')
    expect(JSON.parse(args[settingsIndex + 1])).toEqual({
      agentMode: '',
      toolPermission: 'request-review',
      allowNonWorkspaceAccess: true,
      permissions: {
        allow: ['read_file(*)'],
        deny: [
          'write_file(*)',
          'command(*)',
          'mcp(*)',
          'read_url(*)',
          'execute_url(*)',
          'unsandboxed(*)'
        ]
      }
    })
  })

  it('refuses a toolFree run when agy does not support --settings', async () => {
    const planned = planCommitMessageGeneration(
      { agentId: 'antigravity', model: 'default', toolFree: true },
      'clean up dictated text'
    )
    expect(planned.ok).toBe(true)
    if (!planned.ok) {
      return
    }
    await expect(
      prepareSourceControlReadOnlyPlan({
        agentId: 'antigravity',
        plan: planned.plan,
        target: { kind: 'local', cwd: process.cwd() },
        signal: new AbortController().signal,
        spawnAgent: helpProbeSpawner('  --model  Model to use\n'),
        operation: 'conversation-name'
      }).result
    ).rejects.toThrow('The agent cannot apply session-only text task settings')
  })
})

describe('agent-mode-architect text tasks', () => {
  const local = { kind: 'local' as const, cwd: process.cwd() }
  const zeroAuthority = {
    agentMode: '',
    toolPermission: 'strict',
    allowNonWorkspaceAccess: false,
    disableSlashCommands: true,
    permissions: {
      allow: [],
      ask: [],
      deny: [
        'read_file(*)',
        'write_file(*)',
        'command(*)',
        'mcp(*)',
        'read_url(*)',
        'execute_url(*)',
        'unsandboxed(*)'
      ]
    }
  }

  it('forces toolFree for Antigravity from the operation alone', async () => {
    const params = textGenerationPlanParams(
      { agentId: 'antigravity', model: 'default' },
      'agent-mode-architect',
      local
    )
    expect(params.toolFree).toBe(true)
    // Even a plan built without the flag gets the zero-authority settings for this operation.
    const planned = planCommitMessageGeneration({ agentId: 'antigravity', model: 'default' }, 'x')
    expect(planned.ok).toBe(true)
    if (!planned.ok) {
      return
    }
    const prepared = await prepareSourceControlReadOnlyPlan({
      agentId: 'antigravity',
      plan: planned.plan,
      target: local,
      signal: new AbortController().signal,
      spawnAgent: helpProbeSpawner(
        '  --settings  Settings\n  --mode  Execution mode\n  --disable-slash-commands  Disable slash commands\n'
      ),
      operation: 'agent-mode-architect'
    }).result
    const args = prepared.args.map(generationArgumentText)
    expect(JSON.parse(args[args.indexOf('--settings') + 1])).toEqual(zeroAuthority)
  })

  it('forces toolFree for Claude: no tools, strict MCP, no hooks, dontAsk', () => {
    const params = textGenerationPlanParams(
      { agentId: 'claude', model: 'sonnet' },
      'agent-mode-architect',
      local
    )
    expect(params.toolFree).toBe(true)
    const planned = planCommitMessageGeneration(params, 'draft a team')
    expect(planned.ok).toBe(true)
    if (!planned.ok) {
      return
    }
    const args = planned.plan.args.map(generationArgumentText)
    expect(args[args.indexOf('--tools') + 1]).toBe('')
    expect(args).not.toContain('--allowedTools')
    expect(args).toContain('--strict-mcp-config')
    expect(args[args.indexOf('--settings') + 1]).toBe('{"disableAllHooks":true}')
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk')
  })

  it('never lets a Claude command override carry flags into the tool-free run', () => {
    expect(
      agentModeArchitectCommandOverride(
        'claude',
        'claude --mcp-config m.json --allowedTools mcp__*'
      )
    ).toBeUndefined()
    expect(
      agentModeArchitectCommandOverride('claude', 'claude --dangerously-skip-permissions')
    ).toBe(undefined)
    expect(
      agentModeArchitectCommandOverride('claude', '"C:/Program Files/claude/claude.exe"')
    ).toBe('"C:/Program Files/claude/claude.exe"')
    // Antigravity's flags are stripped by its own tool-free planner.
    expect(agentModeArchitectCommandOverride('antigravity', 'agy --add-dir /etc')).toBe(
      'agy --add-dir /etc'
    )
  })
})
