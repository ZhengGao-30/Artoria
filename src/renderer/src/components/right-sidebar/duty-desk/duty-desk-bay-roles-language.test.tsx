// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import enRuntimeRequired from '@/i18n/en-runtime-required.json'
import { i18n, setRendererUiLanguage } from '@/i18n/i18n'
import { chineseIn, shownText } from '@/i18n/shown-text.fixture'
import { useAppStore } from '@/store'
import { acceptedAgentStatuses } from '@/store/slices/agent-status/status-ownership/accepted-agent-statuses'
import { createDefaultAgentModesSettings } from '../../../../../shared/agent-modes/agent-mode-presets'
import type { AgentChildWorkView } from '../../../../../shared/agent-status/child-work/agent-status-child-work-view'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import { DutyDeskLiveCrew } from './DutyDeskLiveCrew'
import { DutyDeskModeFormation } from './DutyDeskModeFormation'

const { launchAgent } = vi.hoisted(() => ({ launchAgent: vi.fn((): object | null => null) }))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }))
vi.mock('@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  launchAgentInNewTabWithOutcome: launchAgent
}))
vi.mock('@/runtime/native-chat/requests/structured-agent-session-call', () => ({
  callStructuredAgentSession: async () => null
}))

const modes = createDefaultAgentModesSettings().modes
// The built-in names are saved in both languages, and a tooltip shows them whole.
const bilingualNames = modes.flatMap((mode) => [
  mode.name,
  ...mode.routes.map((route) => route.label)
])

function chineseShown(text: string): string[] {
  return chineseIn(bilingualNames.reduce((rest, name) => rest.replaceAll(name, ''), text))
}

function toastTexts(): string[] {
  return [toast.success, toast.error].flatMap((show) =>
    vi.mocked(show).mock.calls.map((call) => JSON.stringify(call))
  )
}

const writeClipboardText = vi.fn(async () => {})
const button = (name: string | RegExp): HTMLElement => screen.getAllByRole('button', { name })[0]!

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('api', { ui: { writeClipboardText } })
  useAppStore.setState({
    settings: getDefaultSettings('/home/test'),
    activeWorktreeId: 'repo-1::/work',
    activeRepoId: 'repo-1',
    agentStatusByPaneKey: acceptedAgentStatuses(),
    updateSettings: async (patch) =>
      useAppStore.setState(({ settings }) => ({ settings: settings && { ...settings, ...patch } }))
  })
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

describe('the language of the bay roles', () => {
  // German has no texts of its own here yet, so it shows the English ones.
  it.each(['en', 'de'] as const)('shows no Chinese in %s, menus included', async (language) => {
    await setRendererUiLanguage(language)
    render(<DutyDeskModeFormation />)
    fireEvent.click(button('Add role'))
    expect(screen.getByText('This project is not bound to a bay', { exact: false })).toBeTruthy()
    expect(chineseShown(shownText(document.body))).toEqual([])

    const pickers = [
      'Switch mode',
      'Check-in interval',
      'Front-Desk agent',
      'Front-Desk thinking effort',
      'Front-Desk sub-model',
      'Permission scope'
    ].map((name) => screen.getByRole('combobox', { name }))
    for (const picker of pickers) {
      fireEvent.keyDown(picker, { key: 'Enter' })
      const list = screen.getByRole('listbox')
      expect(chineseShown(shownText(list))).toEqual([])
      fireEvent.keyDown(list, { key: 'Escape' })
    }
  })

  it.each(['en', 'de'] as const)('answers every action without Chinese in %s', async (language) => {
    await setRendererUiLanguage(language)
    render(<DutyDeskModeFormation />)

    fireEvent.click(button('Add role'))
    fireEvent.click(button('Add'))
    fireEvent.change(screen.getByPlaceholderText(/^Role name/), { target: { value: 'Baseline' } })
    fireEvent.click(button('Add'))
    fireEvent.click(button('Delete "Baseline"'))

    launchAgent.mockReturnValueOnce({}).mockReturnValueOnce({})
    fireEvent.click(button(/^Dispatch "/))
    fireEvent.click(button('Check in now'))
    fireEvent.click(button(/^Dispatch "/))
    fireEvent.click(button('Check in now'))
    writeClipboardText.mockRejectedValueOnce(new Error('no clipboard'))
    fireEvent.click(button('Check in now'))

    await waitFor(() => expect(toastTexts()).toHaveLength(8))
    expect(chineseShown(toastTexts().join('\n'))).toEqual([])
  })

  it('stays Chinese in Traditional Chinese, which falls back to English and not to Simplified', async () => {
    await setRendererUiLanguage('zh-Hant')
    render(<DutyDeskModeFormation />)
    expect(screen.getByText('艙內分工')).toBeTruthy()
    expect(button('AI 調整分工')).toBeTruthy()
    fireEvent.click(button('新增分工'))
    expect(screen.getByRole('combobox', { name: '權限範圍' })).toBeTruthy()

    const keys = [
      ...Object.keys(enRuntimeRequired.dutyDesk.modeFormation),
      'aiAssist',
      'editInWorkshop'
    ]
    const missing = keys.filter(
      (key) => !i18n.getResource('zh-Hant', 'translation', `dutyDesk.modeFormation.${key}`)
    )
    expect(missing).toEqual([])
  })
})

function crewRow(paneKey: string, entry: Partial<AgentStatusEntry>): [string, AgentStatusEntry] {
  const base = { state: 'working', prompt: '', updatedAt: 1_000, stateStartedAt: 900 } as const
  return [paneKey, { ...base, paneKey, stateHistory: [], worktreeId: 'repo-1::/work', ...entry }]
}

function subTask(state: AgentChildWorkView['state']): AgentChildWorkView {
  return {
    id: state,
    kind: 'agent',
    name: 'Survey',
    state,
    membership: 'live',
    firstObservedAt: 1,
    observedAt: 1,
    stoppable: false,
    invocation: { invocationId: state, generation: 1 }
  }
}

describe('the language of the live crew', () => {
  // Between them the three agents show every role and state.
  const crew = acceptedAgentStatuses([
    crewRow('worker', {
      agentType: 'claude',
      orchestration: { taskId: 'task', dispatchId: 'dispatch' },
      children: [subTask('working'), subTask('waiting'), subTask('done')]
    }),
    crewRow('front-desk', { agentType: modes[0]!.frontDesk.agent, state: 'waiting' }),
    crewRow('chat', { agentType: 'opencode', state: 'done' })
  ])

  it.each([
    ['en', 'en'],
    ['de', 'en'],
    ['zh-Hant', 'zh-Hant']
  ] as const)('shows every text in %s from %s', async (language, source) => {
    await setRendererUiLanguage(language)
    const { empty, ...others } = Object.fromEntries(
      Object.keys(enRuntimeRequired.dutyDesk.liveCrew).map((key) => [
        key,
        String(i18n.getResource(source, 'translation', `dutyDesk.liveCrew.${key}`))
      ])
    )
    const expectNoChinese = (): void => {
      if (source === 'en') {
        expect(chineseIn(shownText(document.body))).toEqual([])
      }
    }

    const { unmount } = render(<DutyDeskLiveCrew />)
    expect(screen.getByText(empty!)).toBeTruthy()
    expectNoChinese()
    unmount()

    useAppStore.setState({ agentStatusByPaneKey: crew })
    render(<DutyDeskLiveCrew />)
    const notShown = Object.values(others).filter((text) => !screen.queryAllByText(text).length)
    expect(notShown).toEqual([])
    expect(Object.keys(others)).toHaveLength(10)
    expectNoChinese()
  })
})
