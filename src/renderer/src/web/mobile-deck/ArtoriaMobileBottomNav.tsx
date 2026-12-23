import type React from 'react'
import { useDutyDeskAgent } from '@/components/right-sidebar/duty-desk/use-duty-desk-agent'
import { useTranslate } from '@/i18n/use-translate'
import type { MobileDeckTab } from './use-mobile-web-deck-mode'

type ArtoriaMobileBottomNavProps = {
  activeTab: MobileDeckTab
  onSelectTab: (tab: MobileDeckTab) => void
}

export function ArtoriaMobileBottomNav({
  activeTab,
  onSelectTab
}: ArtoriaMobileBottomNavProps): React.JSX.Element {
  const t = useTranslate()
  const dutyEntry = useDutyDeskAgent()
  const dutyNeedsAttention =
    dutyEntry?.state === 'working' ||
    dutyEntry?.state === 'waiting' ||
    dutyEntry?.state === 'blocked'
  const dutyTone =
    dutyEntry?.state === 'waiting' || dutyEntry?.state === 'blocked' ? 'gold' : 'emerald'

  const tabIndex =
    activeTab === 'chat' ? 0 : activeTab === 'duty' ? 1 : activeTab === 'terminal' ? 2 : 3

  return (
    <nav
      className="art-mdeck-nav"
      aria-label={t('artoria.mobileDeck.navLabel', 'Artoria 星穹移动指挥舱导航')}
      data-tab-idx={tabIndex}
      data-testid="artoria-mobile-bottom-nav"
    >
      <i className="art-mdeck-nav-slider" aria-hidden />
      <button type="button" aria-pressed={activeTab === 'chat'} onClick={() => onSelectTab('chat')}>
        <span className="art-mdeck-nav-glyph" aria-hidden>
          💬
        </span>
        <span>{t('artoria.mobileDeck.tabChat', '对话')}</span>
      </button>

      <button type="button" aria-pressed={activeTab === 'duty'} onClick={() => onSelectTab('duty')}>
        <span className="art-mdeck-nav-glyph" aria-hidden>
          🌟
          {dutyNeedsAttention ? (
            <b
              className="art-mdeck-nav-badge"
              data-tone={dutyTone}
              data-testid="mobile-duty-live-dot"
            />
          ) : null}
        </span>
        <span>{t('artoria.mobileDeck.tabDuty', '值班室')}</span>
      </button>

      <button
        type="button"
        aria-pressed={activeTab === 'terminal'}
        onClick={() => onSelectTab('terminal')}
      >
        <span className="art-mdeck-nav-glyph" aria-hidden>
          ⌨️
        </span>
        <span>{t('artoria.mobileDeck.tabTerminal', '终端')}</span>
      </button>

      <button
        type="button"
        aria-pressed={activeTab === 'workspaces'}
        onClick={() => onSelectTab('workspaces')}
      >
        <span className="art-mdeck-nav-glyph" aria-hidden>
          🗂️
        </span>
        <span>{t('artoria.mobileDeck.tabWorkspaces', '工作区')}</span>
      </button>
    </nav>
  )
}
