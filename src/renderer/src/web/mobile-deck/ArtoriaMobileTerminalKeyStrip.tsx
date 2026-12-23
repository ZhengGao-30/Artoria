import type React from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { getActiveWorktreeRuntimeEnvironmentId } from '@/components/terminal/workbench/terminal-workspace-model'
import { useTranslate } from '@/i18n/use-translate'
import { createWebRuntimeSessionTerminal } from '@/runtime/hosted-terminals/creation/web-runtime-terminal-creation'
import { sendRuntimePtyInput } from '@/runtime/hosted-terminals/input/runtime-terminal-input-send'
import { useAppStore } from '@/store/index'

type QuickKeyItem = {
  id: string
  label: string
  sequence: string
  accent?: boolean
}

const TERMINAL_QUICK_KEYS: readonly QuickKeyItem[] = [
  { id: 'esc', label: 'Esc', sequence: '\u001b' },
  { id: 'tab', label: 'Tab', sequence: '\t' },
  { id: 'ctrl-c', label: 'Ctrl+C', sequence: '\u0003' },
  { id: 'ctrl-d', label: 'Ctrl+D', sequence: '\u0004' },
  { id: 'up', label: '↑', sequence: '\u001b[A' },
  { id: 'down', label: '↓', sequence: '\u001b[B' },
  { id: 'left', label: '←', sequence: '\u001b[D' },
  { id: 'right', label: '→', sequence: '\u001b[C' },
  { id: 'enter', label: 'Enter', sequence: '\r', accent: true }
]

export function resolveActiveWorkspacePtyId(): string | null {
  const state = useAppStore.getState()
  const worktreeId = state.activeWorktreeId
  if (!worktreeId) {
    return null
  }

  const unifiedTabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  const activeGroupId = state.activeGroupIdByWorktree[worktreeId]
  const activeGroup =
    (state.groupsByWorktree[worktreeId] ?? []).find((group) => group.id === activeGroupId) ?? null
  const activeUnified = activeGroup?.activeTabId
    ? unifiedTabs.find((candidate) => candidate.id === activeGroup.activeTabId)
    : undefined

  let terminalTabId: string | null = null
  if (activeUnified?.contentType === 'terminal') {
    terminalTabId = activeUnified.entityId
  } else {
    const firstShellUnified = unifiedTabs.find(
      (candidate) => candidate.contentType === 'terminal' && candidate.viewMode !== 'chat'
    )
    terminalTabId =
      firstShellUnified?.entityId ??
      state.activeTabIdByWorktree[worktreeId] ??
      state.activeTabId ??
      null
  }

  if (!terminalTabId) {
    return null
  }

  const layout = state.terminalLayoutsByTabId[terminalTabId]
  if (layout?.activeLeafId && layout.ptyIdsByLeafId?.[layout.activeLeafId]) {
    return layout.ptyIdsByLeafId[layout.activeLeafId] ?? null
  }

  const boundPty = state.ptyIdsByTabId[terminalTabId]?.[0]
  if (boundPty) {
    return boundPty
  }

  const legacyTab = (state.tabsByWorktree[worktreeId] ?? []).find((tab) => tab.id === terminalTabId)
  return legacyTab?.ptyId ?? null
}

export function ArtoriaMobileTerminalKeyStrip(): React.JSX.Element {
  const t = useTranslate()
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const hasShellTerminalTab = useAppStore((s) => {
    const wId = s.activeWorktreeId
    if (!wId) {
      return false
    }
    const unified = s.unifiedTabsByWorktree[wId] ?? []
    if (unified.some((tab) => tab.contentType === 'terminal' && tab.viewMode !== 'chat')) {
      return true
    }
    return (s.tabsByWorktree[wId]?.length ?? 0) > 0
  })

  const handleSendKey = (item: QuickKeyItem): void => {
    const ptyId = resolveActiveWorkspacePtyId()
    if (ptyId) {
      sendRuntimePtyInput(ptyId, item.sequence, 'driving')
      return
    }
    void window.api?.ui
      ?.writeClipboardText(item.sequence)
      .then(() => {
        toast.message(
          t('artoria.mobileDeck.keyCopiedFallback', '当前无活跃终端，控制序列 {{key}} 已复制', {
            key: item.label
          })
        )
      })
      .catch(() => {})
  }

  const handleCreateTerminal = (): void => {
    const state = useAppStore.getState()
    const worktreeId = state.activeWorktreeId
    if (!worktreeId) {
      return
    }
    const targetGroupId =
      state.activeGroupIdByWorktree[worktreeId] ?? state.groupsByWorktree[worktreeId]?.[0]?.id
    const environmentId = getActiveWorktreeRuntimeEnvironmentId(worktreeId)
    if (environmentId) {
      void createWebRuntimeSessionTerminal(
        {
          worktreeId,
          environmentId,
          targetGroupId,
          activate: true
        },
        { userAct: true }
      )
    }
  }

  return (
    <div
      className="art-mdeck-keystrip"
      role="toolbar"
      aria-label={t('artoria.mobileDeck.terminalKeysLabel', '终端快捷控制键')}
      data-testid="artoria-mobile-terminal-keystrip"
    >
      {activeWorktreeId && !hasShellTerminalTab ? (
        <button type="button" className="art-mdeck-key is-new" onClick={handleCreateTerminal}>
          <Plus size={12} aria-hidden />
          {t('artoria.mobileDeck.newTerminalBtn', '新建终端')}
        </button>
      ) : null}

      {TERMINAL_QUICK_KEYS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={item.accent ? 'art-mdeck-key is-accent' : 'art-mdeck-key'}
          onPointerDown={(event) => {
            // Keep virtual keyboard / xterm focus intact while tapping quick keys.
            event.preventDefault()
          }}
          onClick={() => handleSendKey(item)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
