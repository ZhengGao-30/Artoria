import { describe, expect, it } from 'vitest'
import { ANTIGRAVITY_ACP_DIALECT } from '../acp-dialects/antigravity-dialect'
import type { SessionConfigOption } from '../generated/acp-protocol.generated'
import type { AcpConversationBackend } from '../launch/acp-launch-contract'
import type { AcpStructuredLaunch } from '../launch/acp-structured-launch-resolution'
import { restoreReplacementModel } from '../options/acp-new-session-model'
import { applyAcpSessionOption } from '../options/acp-session-option-write'
import { AcpStructuredOptions } from '../options/acp-structured-options'
import type { AcpStructuredConnection } from '../process/acp-structured-connection'
import { prepareAcpMessageOptions } from './acp-message-execution-options'

function createAntigravityCarbonHarness(initialModel = 'gemini-4-neon', initialEffort = 'low') {
  const availableModels = [
    { modelId: 'gemini-4-neon-low', name: 'Gemini 4 Neon (Low)' },
    { modelId: 'gemini-4-neon-medium', name: 'Gemini 4 Neon (Medium)' },
    { modelId: 'gemini-4-neon-high', name: 'Gemini 4 Neon (High)' },
    { modelId: 'gemini-4-neon-xhigh', name: 'Gemini 4 Neon (Extra high)' },
    { modelId: 'gemini-4-carbon-low', name: 'Gemini 4 Carbon (Low)' },
    { modelId: 'gemini-4-carbon-medium', name: 'Gemini 4 Carbon (Medium)' },
    { modelId: 'gemini-4-carbon-high', name: 'Gemini 4 Carbon (High)' },
    { modelId: 'magpie/copilot/gemini-4-carbon:low', name: 'magpie/copilot/gemini-4-carbon:low' },
    {
      modelId: 'magpie/copilot/gemini-4-carbon:medium',
      name: 'magpie/copilot/gemini-4-carbon:medium'
    },
    { modelId: 'magpie/copilot/gemini-4-carbon:high', name: 'magpie/copilot/gemini-4-carbon:high' }
  ]

  const modelChoices = [
    { value: 'gemini-4-neon', name: 'Gemini 4 Neon' },
    { value: 'gemini-4-carbon', name: 'Gemini 4 Carbon' },
    { value: 'magpie/copilot/gemini-4-carbon:low', name: 'magpie/copilot/gemini-4-carbon:low' },
    {
      value: 'magpie/copilot/gemini-4-carbon:medium',
      name: 'magpie/copilot/gemini-4-carbon:medium'
    },
    { value: 'magpie/copilot/gemini-4-carbon:high', name: 'magpie/copilot/gemini-4-carbon:high' }
  ]

  const buildConfig = (modelValue: string, effortValue?: string): SessionConfigOption[] => [
    {
      id: 'model',
      name: 'Model',
      category: 'model',
      type: 'select',
      currentValue: modelValue,
      options: modelChoices
    },
    ...(modelValue === 'gemini-4-neon'
      ? [
          {
            id: 'thought_level',
            name: 'Thinking Level',
            category: 'thought_level' as const,
            type: 'select' as const,
            currentValue: effortValue ?? 'low',
            options: [
              { value: 'low', name: 'Low' },
              { value: 'medium', name: 'Medium' },
              { value: 'high', name: 'High' },
              { value: 'xhigh', name: 'Extra high' }
            ]
          }
        ]
      : modelValue === 'gemini-4-carbon'
        ? [
            {
              id: 'thought_level',
              name: 'Thinking Level',
              category: 'thought_level' as const,
              type: 'select' as const,
              currentValue: effortValue ?? 'low',
              options: [
                { value: 'low', name: 'Low' },
                { value: 'medium', name: 'Medium' },
                { value: 'high', name: 'High' }
              ]
            }
          ]
        : [])
  ]

  let currentRawModel = initialModel
  let currentThoughtLevel: string | undefined = initialEffort
  const writes: { configId: string; value: string }[] = []
  const options = new AcpStructuredOptions(ANTIGRAVITY_ACP_DIALECT)
  const initialConcrete = initialModel.includes(':')
    ? initialModel
    : `${initialModel}-${initialEffort}`
  options.adoptSession(
    {
      models: { currentModelId: initialConcrete, availableModels },
      configOptions: buildConfig(currentRawModel, currentThoughtLevel)
    },
    'new'
  )

  const session = {
    spec: { agent: 'antigravity', dialect: ANTIGRAVITY_ACP_DIALECT },
    options,
    connection: {
      setConfigOption: async (configId: string, value: string) => {
        writes.push({ configId, value })
        if (configId === 'model') {
          currentRawModel = value
          if (value === 'gemini-4-carbon' && currentThoughtLevel === 'xhigh') {
            currentThoughtLevel = 'high'
          }
        } else if (configId === 'thought_level') {
          currentThoughtLevel = value
        }
        return { configOptions: buildConfig(currentRawModel, currentThoughtLevel) }
      },
      setModel: async () => ({})
    }
  }

  const writeOption = (
    key: 'interactionMode' | 'model' | 'thinking' | 'effort' | 'fastMode',
    value: string
  ) => applyAcpSessionOption(session, { key, value }, { agent: 'antigravity', timeoutMs: 5_000 })

  return { options, session, writes, writeOption }
}

describe('Antigravity effort ceiling clamping for gemini-4-carbon', () => {
  it('clamps xhigh to high on built-in gemini-4-carbon and colon variants in prepareAcpMessageOptions', async () => {
    const { options, session, writes, writeOption } = createAntigravityCarbonHarness(
      'gemini-4-neon',
      'low'
    )

    const result = await prepareAcpMessageOptions(
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: prepareAcpMessageOptions only accesses spec and options here.
      session as unknown as Parameters<typeof prepareAcpMessageOptions>[0],
      { model: 'gemini-4-carbon', effort: 'xhigh' },
      writeOption,
      () => true
    )

    expect(result).toEqual({ applied: true, confirmedModel: 'gemini-4-carbon' })
    expect(writes).toEqual([
      { configId: 'model', value: 'gemini-4-carbon' },
      { configId: 'thought_level', value: 'high' }
    ])
    expect(options.read().current).toMatchObject({
      model: 'gemini-4-carbon',
      effort: 'high'
    })
    expect(options.concreteModelId()).toBe('gemini-4-carbon-high')

    // Also clamps colon-variant gateway family (`magpie/copilot/gemini-4-carbon` + `xhigh` -> `:high`).
    writes.length = 0
    const gatewayResult = await prepareAcpMessageOptions(
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: prepareAcpMessageOptions only accesses spec and options here.
      session as unknown as Parameters<typeof prepareAcpMessageOptions>[0],
      { model: 'magpie/copilot/gemini-4-carbon', effort: 'xhigh' },
      writeOption,
      () => true
    )
    expect(gatewayResult).toEqual({
      applied: true,
      confirmedModel: 'magpie/copilot/gemini-4-carbon'
    })
    expect(options.concreteModelId()).toBe('magpie/copilot/gemini-4-carbon:high')
  })

  it('clamps xhigh to high on gemini-4-carbon during new-session restoreReplacementModel without throwing', async () => {
    const { options, writes, writeOption } = createAntigravityCarbonHarness('gemini-4-neon', 'low')

    const launch = {
      spec: { agent: 'antigravity', dialect: ANTIGRAVITY_ACP_DIALECT },
      intendedOptions: { model: 'gemini-4-carbon', effort: 'xhigh' }
    }
    const connection = { exited: false, closed: false }
    const backend: AcpConversationBackend = {
      record: () => undefined
    }

    const concrete = await restoreReplacementModel(
      {
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: restoreReplacementModel reads spec, intendedOptions, and resume only.
        launch: launch as unknown as AcpStructuredLaunch,
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: restoreReplacementModel checks exited/closed flags only.
        connection: connection as unknown as AcpStructuredConnection,
        options,
        deps: {},
        signal: new AbortController().signal
      },
      backend,
      (key, value) => writeOption(key, value)
    )

    expect(concrete).toBe('gemini-4-carbon-high')
    expect(writes).toEqual([
      { configId: 'model', value: 'gemini-4-carbon' },
      { configId: 'thought_level', value: 'high' }
    ])
    expect(options.read().current).toMatchObject({
      model: 'gemini-4-carbon',
      effort: 'high'
    })
  })
})
