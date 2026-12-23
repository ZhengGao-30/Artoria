import { useMemo } from 'react'
import type React from 'react'
import { ChevronDown, FlaskConical, Hammer, Plus } from 'lucide-react'
import { setActiveAgentMode } from '@/app-shell/chrome/SkyBarBaySwitch'
import { SkyBarCustomBayMenu } from '@/app-shell/chrome/SkyBarCustomBayMenu'
import { ArtoriaStarlightCrest } from '@/components/mobile/ArtoriaStarlightCrest'
import { useTranslate } from '@/i18n/use-translate'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'
import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../shared/agent-modes/agent-mode-ids'
import { normalizeAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { MobileDeckTab } from './use-mobile-web-deck-mode'

function selectActiveWorkspacePillLabel(state: AppState): string {
  if (!state.activeWorktreeId) {
    return ''
  }
  const worktree = findWorktreeById(state, state.activeWorktreeId)
  if (!worktree) {
    return ''
  }
  const repo = state.repos.find((candidate) => candidate.id === worktree.repoId)
  const wsName =
    worktree.displayName || worktree.branch || worktree.path.split(/[/\\]/).findLast(Boolean) || ''
  if (repo?.displayName && wsName && repo.displayName !== wsName) {
    return `${repo.displayName} · ${wsName}`
  }
  return wsName || repo?.displayName || ''
}

type ArtoriaMobileTopBarProps = {
  activeTab: MobileDeckTab
  onToggleWorkspaces: () => void
}

export function ArtoriaMobileTopBar({
  activeTab,
  onToggleWorkspaces
}: ArtoriaMobileTopBarProps): React.JSX.Element {
  const t = useTranslate()
  const workspaceLabel = useAppStore(selectActiveWorkspacePillLabel)
  const rawModes = useAppStore((s) => s.settings?.agentModes)
  const agentModes = useMemo(() => normalizeAgentModesSettings(rawModes), [rawModes])
  const activeModeId = agentModes.activeModeId

  const bayIdx =
    activeModeId === RESEARCH_MODE_ID ? 0 : activeModeId === ENGINEERING_MODE_ID ? 1 : 2

  return (
    <header className="art-mdeck-header" data-testid="artoria-mobile-topbar">
      <div className="art-mdeck-topbar-row">
        <div className="art-mdeck-brand">
          <ArtoriaStarlightCrest size={24} />
          <span className="art-mdeck-wordmark">Artoria</span>
        </div>

        <span className="art-mdeck-e2ee" title="X25519 + AES-256-GCM End-to-End Encrypted">
          <i className="art-mdeck-e2ee-dot" aria-hidden />
          E2EE
        </span>

        <button
          type="button"
          className="art-mdeck-ws-pill"
          aria-pressed={activeTab === 'workspaces'}
          onClick={onToggleWorkspaces}
          data-testid="artoria-mobile-workspace-pill"
        >
          <span>{workspaceLabel || t('artoria.mobileDeck.selectWorkspace', '选择工作区')}</span>
          <ChevronDown size={13} aria-hidden />
        </button>

        <button
          type="button"
          className="art-mdeck-new-btn"
          aria-label={t('agShell.sidebar.newConversation', '新建对话')}
          onClick={() =>
            useAppStore
              .getState()
              .openModal('new-workspace-composer', { telemetrySource: 'sidebar' })
          }
          data-testid="artoria-mobile-new-chat-btn"
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden />
        </button>
      </div>

      <div
        className="art-mdeck-bays"
        role="group"
        aria-label={t('artoria.wp2.bay.switchLabel', '三舱切换')}
        data-bay-idx={bayIdx}
      >
        <i className="art-mdeck-bays-line" aria-hidden />
        <button
          type="button"
          aria-pressed={activeModeId === RESEARCH_MODE_ID}
          onClick={() => setActiveAgentMode(RESEARCH_MODE_ID)}
        >
          <FlaskConical size={13} strokeWidth={1.8} aria-hidden />
          <span>{t('artoria.wp2.bay.research', '科研')}</span>
        </button>

        <button
          type="button"
          aria-pressed={activeModeId === ENGINEERING_MODE_ID}
          onClick={() => setActiveAgentMode(ENGINEERING_MODE_ID)}
        >
          <Hammer size={13} strokeWidth={1.8} aria-hidden />
          <span>{t('artoria.wp2.bay.engineering', '工程')}</span>
        </button>

        <SkyBarCustomBayMenu agentModes={agentModes} onActivate={setActiveAgentMode} />
      </div>
    </header>
  )
}
