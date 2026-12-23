import { useTranslate } from '@/i18n/use-translate'
import type { MobileDeckOverrideMode } from './use-mobile-web-deck-mode'

type ViewSwitchProps = { setOverrideMode: (mode: MobileDeckOverrideMode) => void }

/** Sits under the workspace list of the phone layout and opens the three-pane desktop view. */
export function MobileDeckToDesktopButton({ setOverrideMode }: ViewSwitchProps) {
  const t = useTranslate()
  return (
    <div className="art-mdeck-ws-footer">
      <button
        type="button"
        className="art-mdeck-desktop-switch-btn"
        data-testid="artoria-switch-desktop-view-btn"
        onClick={() => setOverrideMode('force-desktop')}
      >
        {t('artoria.mobileDeck.switchDesktop', '⇄ 切换完整桌面三栏视图')}
      </button>
    </div>
  )
}

/** Floats over the desktop view on a phone and leads back to the phone layout. */
export function DesktopToMobileDeckButton({ setOverrideMode }: ViewSwitchProps) {
  const t = useTranslate()
  return (
    <button
      type="button"
      className="art-mdeck-return-pill"
      data-testid="artoria-return-mobile-deck-pill"
      onClick={() => setOverrideMode('auto-mobile')}
    >
      {t('artoria.mobileDeck.returnMobile', '📱 返回移动指挥舱')}
    </button>
  )
}
