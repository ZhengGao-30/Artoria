// @vitest-environment happy-dom

import { cleanup, fireEvent, render, renderHook, screen, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import WebConnect from '../pairing/WebConnect'
import { ArtoriaMobileBottomNav } from './ArtoriaMobileBottomNav'
import {
  ArtoriaMobileTerminalKeyStrip,
  resolveActiveWorkspacePtyId
} from './ArtoriaMobileTerminalKeyStrip'
import { useMobileWebDeckMode } from './use-mobile-web-deck-mode'
import { useAppStore } from '@/store/index'

const { sendRuntimePtyInputMock, dutyAgentMock } = vi.hoisted(() => ({
  sendRuntimePtyInputMock: vi.fn((..._args: unknown[]) => true),
  dutyAgentMock: vi.fn((): { state: 'working' | 'waiting' | 'done' } | null => null)
}))

vi.mock('@/runtime/hosted-terminals/input/runtime-terminal-input-send', () => ({
  sendRuntimePtyInput: (...args: unknown[]) => sendRuntimePtyInputMock(...args)
}))

vi.mock('@/components/right-sidebar/duty-desk/use-duty-desk-agent', () => ({
  useDutyDeskAgent: () => dutyAgentMock()
}))

describe('Mobile Web Command Deck & WebConnect Rebrand', () => {
  const originalMatchMedia = window.matchMedia

  beforeEach(() => {
    window.localStorage.clear()
    sendRuntimePtyInputMock.mockClear()
    dutyAgentMock.mockReturnValue(null)
  })

  afterEach(() => {
    cleanup()
    Reflect.deleteProperty(window, '__ORCA_WEB_CLIENT__')
    window.matchMedia = originalMatchMedia
  })

  it('activates mobile deck mode only in paired web client below 768px and supports force-desktop override', () => {
    Reflect.set(window, '__ORCA_WEB_CLIENT__', true)
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => useMobileWebDeckMode())
    expect(result.current.isMobileDeckActive).toBe(true)
    expect(result.current.isForceDesktopOnMobile).toBe(false)
    expect(result.current.activeTab).toBe('chat')

    act(() => {
      result.current.setOverrideMode('force-desktop')
    })
    expect(result.current.isMobileDeckActive).toBe(false)
    expect(result.current.isForceDesktopOnMobile).toBe(true)

    act(() => {
      result.current.setOverrideMode('auto-mobile')
      result.current.setActiveTab('terminal')
    })
    expect(result.current.isMobileDeckActive).toBe(true)
    expect(result.current.activeTab).toBe('terminal')
  })

  it('renders ArtoriaMobileBottomNav with 4 tabs and Duty Desk live indicator when an agent is working', () => {
    const onSelectTab = vi.fn()
    dutyAgentMock.mockReturnValue({ state: 'working' })

    render(<ArtoriaMobileBottomNav activeTab="chat" onSelectTab={onSelectTab} />)
    expect(screen.getByTestId('mobile-duty-live-dot')).toBeTruthy()

    const buttons = screen.getByTestId('artoria-mobile-bottom-nav').querySelectorAll('button')
    expect(buttons).toHaveLength(4)
    fireEvent.click(buttons[1]!)
    expect(onSelectTab).toHaveBeenCalledWith('duty')
  })

  it('dispatches quick-key ANSI sequences from ArtoriaMobileTerminalKeyStrip to the active PTY', () => {
    useAppStore.setState({
      activeWorktreeId: 'wt-term-1',
      activeGroupIdByWorktree: { 'wt-term-1': 'grp-1' },
      groupsByWorktree: {
        'wt-term-1': [
          { id: 'grp-1', worktreeId: 'wt-term-1', activeTabId: 'utab-1', tabOrder: ['utab-1'] }
        ]
      },
      unifiedTabsByWorktree: {
        'wt-term-1': [
          {
            id: 'utab-1',
            entityId: 'ttab-1',
            groupId: 'grp-1',
            worktreeId: 'wt-term-1',
            contentType: 'terminal',
            label: 'zsh',
            customLabel: null,
            color: null,
            sortOrder: 0,
            createdAt: 1
          }
        ]
      },
      ptyIdsByTabId: { 'ttab-1': ['pty-remote-99'] }
    })

    expect(resolveActiveWorkspacePtyId()).toBe('pty-remote-99')

    render(<ArtoriaMobileTerminalKeyStrip />)
    fireEvent.click(screen.getByText('Ctrl+C'))
    expect(sendRuntimePtyInputMock).toHaveBeenCalledWith('pty-remote-99', '\u0003', 'driving')

    fireEvent.click(screen.getByText('↑'))
    expect(sendRuntimePtyInputMock).toHaveBeenCalledWith('pty-remote-99', '\u001b[A', 'driving')
  })

  it('renders WebConnect with Artoria Style 1 branding and zero Orca copy', () => {
    const { container } = render(
      <WebConnect initialPairingInput={null} onConnected={() => undefined} />
    )
    expect(container.textContent).toContain('Artoria')
    expect(container.textContent).toContain('X25519 E2EE')
    expect(container.textContent).not.toContain('Orca')
    const nameInput = container.querySelector('#web-runtime-name')
    expect(nameInput instanceof HTMLInputElement ? nameInput.value : '').toBe('Artoria Workbench')
  })
})
