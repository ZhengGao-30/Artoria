// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import enRuntimeRequired from '@/i18n/en-runtime-required.json'
import { i18n, setRendererUiLanguage, translate } from '@/i18n/i18n'
import { chineseIn, shownText } from '@/i18n/shown-text.fixture'
import { useAppStore } from '@/store'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { ArtoriaMobileBottomNav } from './ArtoriaMobileBottomNav'
import { ArtoriaMobileTerminalKeyStrip } from './ArtoriaMobileTerminalKeyStrip'
import { ArtoriaMobileTopBar } from './ArtoriaMobileTopBar'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }))

const deckKeys = Object.keys(enRuntimeRequired.artoria.mobileDeck).map(
  (key) => `artoria.mobileDeck.${key}`
)

/** The deck with a workspace that has no terminal yet, so it offers one. */
function openDeck(): void {
  render(
    <>
      <ArtoriaMobileTopBar activeTab="chat" onToggleWorkspaces={() => {}} />
      <ArtoriaMobileTerminalKeyStrip />
      <ArtoriaMobileBottomNav activeTab="chat" onSelectTab={() => {}} />
    </>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('api', { ui: { writeClipboardText: async () => {} } })
  useAppStore.setState({
    settings: getDefaultSettings('/home/test'),
    activeWorktreeId: 'repo-1::/work'
  })
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

describe('the language of the phone command deck', () => {
  // German has no texts of its own here yet, so it shows the English ones.
  it.each(['en', 'de'] as const)('shows no Chinese in %s', async (language) => {
    await setRendererUiLanguage(language)
    openDeck()
    expect(screen.getByRole('button', { name: 'Select workspace' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'New Terminal' })).toBeTruthy()
    expect(chineseIn(shownText(document.body))).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'Ctrl+C' }))
    await waitFor(() =>
      expect(toast.message).toHaveBeenCalledWith(
        'No active terminal, so the Ctrl+C control sequence was copied'
      )
    )

    fireEvent.keyDown(screen.getByRole('button', { name: 'Custom' }), { key: 'Enter' })
    expect(chineseIn(shownText(screen.getByRole('menu')))).toEqual([])

    // The two buttons that switch between the deck and the desktop view are drawn elsewhere.
    expect(deckKeys.flatMap((key) => chineseIn(translate(key, '没有译文')))).toEqual([])
  })

  it.each([
    ['zh', '选择工作区', '新建终端', '对话'],
    ['zh-Hant', '選擇工作區', '新終端機', '對話']
  ] as const)('keeps its own texts in %s', async (language, workspace, terminal, chat) => {
    await setRendererUiLanguage(language)
    openDeck()
    expect(screen.getByRole('button', { name: workspace })).toBeTruthy()
    expect(screen.getByRole('button', { name: terminal })).toBeTruthy()
    expect(screen.getByText(chat)).toBeTruthy()

    const shared = ['artoria.wp2.bay.research', 'artoria.wp2.bay.engineering']
    const missing = [...deckKeys, ...shared, 'artoria.wp2.bay.switchLabel'].filter(
      (key) => !i18n.getResource(language, 'translation', key)
    )
    expect(missing).toEqual([])
  })
})
