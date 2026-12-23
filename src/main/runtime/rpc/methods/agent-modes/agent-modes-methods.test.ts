import { describe, expect, it, vi } from 'vitest'
import * as ArchitectService from '../../../../agent-modes/agent-mode-architect-service'
import { eraseRpcMethods, type RpcContext } from '../../core'
import { AGENT_MODES_METHODS } from './agent-modes-methods'

describe('AGENT_MODES_METHODS', () => {
  const methods = new Map(eraseRpcMethods(AGENT_MODES_METHODS).map((m) => [m.name, m]))

  function makeContext(getSettings: () => Record<string, unknown>): RpcContext {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: Minimal RpcContext test double provides the exact runtime methods AGENT_MODES_METHODS invokes.
    return {
      runtime: {
        requireStore: () => ({ getSettings }),
        getCommitMessageAgentEnvironmentResolvers: () => undefined
      }
    } as unknown as RpcContext
  }

  it('delegates agentModes.aiAssist to runAgentModeArchitect and catches store errors into { ok: false }', async () => {
    const aiAssist = methods.get('agentModes.aiAssist')!
    expect(aiAssist.permission).toBe('workspace')
    expect(aiAssist.share).toBe('not-shared')

    const invalidResult = await aiAssist.handler(
      { request: { invalid: true } },
      makeContext(() => ({}))
    )
    expect(invalidResult).toMatchObject({ ok: false })

    const spy = vi
      .spyOn(ArchitectService, 'runAgentModeArchitect')
      .mockRejectedValueOnce(new Error('unexpected failure'))
    const caughtResult = await aiAssist.handler(
      { request: {} },
      makeContext(() => ({}))
    )
    expect(caughtResult).toEqual({ ok: false, error: 'unexpected failure' })
    spy.mockRestore()
  })

  it('delegates agentModes.cancelAiAssist to cancelAgentModeArchitect', () => {
    const cancelSpy = vi.spyOn(ArchitectService, 'cancelAgentModeArchitect')
    const cancelMethod = methods.get('agentModes.cancelAiAssist')!
    expect(cancelMethod.permission).toBe('workspace')
    expect(cancelMethod.share).toBe('not-shared')

    const result = cancelMethod.handler(
      { requestId: 'req-123' },
      makeContext(() => ({}))
    )
    expect(result).toEqual({ ok: true })
    expect(cancelSpy).toHaveBeenCalledWith('req-123')
    cancelSpy.mockRestore()
  })
})
