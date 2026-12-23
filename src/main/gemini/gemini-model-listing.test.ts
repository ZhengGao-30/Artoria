import { describe, expect, it, vi } from 'vitest'
import {
  createAcpModelCatalogProbe,
  type AcpModelCatalogProbeDeps
} from '../acp/discovery/acp-model-catalog-probe'
import { GEMINI_LAUNCH_SPEC } from './gemini-acp-launch-spec'
import { parseGeminiModelListing } from './gemini-model-listing'

// `gemini --list-models` as 0.74.1 prints it on Windows, macOS and Linux.
const LISTING_0_74_1 = [
  'Available Gemini Models:',
  '',
  'auto (Auto)',
  '  Description:   Let Gemini CLI decide the best model for the task: gemini-3.1-pro-preview, gemini-3.8-flash',
  '  Context limit: 1,048,576 input tokens / 65,536 output tokens',
  '',
  'gemini-3.1-pro-preview-customtools (gemini-3.1-pro-preview)',
  '  Context limit: 1,048,576 input tokens / 65,536 output tokens',
  '',
  'gemini-3.8-flash (gemini-3.8-flash)',
  '  Context limit: 1,048,576 input tokens / 65,536 output tokens',
  ''
]

const row = (id: string, label: string) => ({
  id,
  label,
  isDefault: false,
  efforts: [],
  effortsKnown: false
})

describe('parseGeminiModelListing', () => {
  it('lists the -m model behind each row with a readable label, skipping Auto and detail lines', () => {
    for (const newline of ['\n', '\r\n']) {
      expect(parseGeminiModelListing(LISTING_0_74_1.join(newline))).toEqual([
        row('gemini-3.1-pro-preview', 'Gemini 3.1 Pro Preview'),
        row('gemini-3.8-flash', 'Gemini 3.8 Flash')
      ])
    }
  })

  it('keeps the listed id behind a display label, deduplicates ids, and drops CLI chatter', () => {
    const stdout = [
      '\u001b[1mAvailable Gemini Models:\u001b[0m',
      'gemini-2.5-pro',
      'gemini-4-lab-preview (Gemini 4 Lab)',
      'gemini-3.8-flash-001 (gemini-3.8-flash)',
      'gemini-3.8-flash (gemini-3.8-flash)',
      'Loaded cached credentials.',
      'Warning',
      'Error: not signed in'
    ].join('\n')

    expect(parseGeminiModelListing(stdout)).toEqual([
      row('gemini-2.5-pro', 'Gemini 2.5 Pro'),
      row('gemini-4-lab-preview', 'Gemini 4 Lab'),
      row('gemini-3.8-flash', 'Gemini 3.8 Flash')
    ])
  })
})

describe('GEMINI_LAUNCH_SPEC model discovery', () => {
  const accountHome = { variable: 'GEMINI_CLI_HOME', path: '/accounts/gemini' } as const

  function makeProbe(
    version: string,
    runListing: NonNullable<AcpModelCatalogProbeDeps['runListing']>
  ) {
    return createAcpModelCatalogProbe(GEMINI_LAUNCH_SPEC, {
      dataDirectory: '/tmp/orca-gemini-test',
      homePath: '/home/test',
      resolveEnvironment: async () => ({ PATH: '/usr/bin' }),
      resolveCommand: () => '/usr/bin/gemini',
      probeVersion: async () => ({ version }),
      runListing
    })
  }

  it.each(['0.72.0', '0.74.1'])(
    'lists models via --list-models on Gemini CLI %s',
    async (version) => {
      const runListing = vi.fn().mockResolvedValue(LISTING_0_74_1.join('\n'))

      const result = await makeProbe(version, runListing)(accountHome)

      expect(runListing.mock.calls[0]?.[0]).toMatchObject({
        command: '/usr/bin/gemini',
        args: ['--list-models']
      })
      expect(result.models.map((model) => model.id)).toEqual([
        'gemini-3.1-pro-preview',
        'gemini-3.8-flash'
      ])
    }
  )

  it('leaves releases before 0.72.0 to their chats without running the flag', async () => {
    const runListing = vi.fn()

    await expect(makeProbe('0.71.2', runListing)(accountHome)).rejects.toThrow(
      'lists its models only through its chats'
    )
    expect(runListing).not.toHaveBeenCalled()
  })
})
