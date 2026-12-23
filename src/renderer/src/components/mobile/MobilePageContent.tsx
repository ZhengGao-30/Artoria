import type React from 'react'
import { Globe, PanelLeft, Shield, Wifi, X } from 'lucide-react'
import { ArtStarGlyph } from '@/app-shell/chrome/ArtStarGlyph'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { PairingNetworkInterface } from '../../../../shared/remote-runtime/pairing/pairing-address-auto-selection'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { ArtoriaAuthorizedDevicesPanel } from './ArtoriaAuthorizedDevicesPanel'
import { ArtoriaNetworkConsent } from './ArtoriaNetworkConsent'
import { ArtoriaLanModeStrip, ArtoriaTailscaleModeStrip } from './ArtoriaNetworkModeStrips'
import { ArtoriaRemoteQrPortalCard } from './ArtoriaRemoteQrPortalCard'
import { ArtoriaStarlightCrest } from './ArtoriaStarlightCrest'
import { ArtoriaTunnelModeStrip } from './ArtoriaTunnelModeStrip'
import { PhoneCarousel } from './PhoneCarousel'
import { isTunnelStopFailed } from './artoria-tunnel-copy'
import {
  isUsableOffer,
  type ArtoriaOfferUse,
  type ArtoriaRemoteConnectionTab,
  type ArtoriaWebQrOffer
} from './artoria-web-offer'

export type MobilePageContentProps = {
  closeMobilePage: () => void
  showMobileButton: boolean
  toggleMobileSidebarButton: () => void
  activeTab: ArtoriaRemoteConnectionTab
  onSelectTab: (tab: ArtoriaRemoteConnectionTab) => void
  tunnelStatus: ArtoriaPublicTunnelStatus
  tunnelActionBusy: boolean
  onStartTunnel: () => void
  onStopTunnel: () => void
  lanInterfaces: readonly PairingNetworkInterface[]
  tailscaleInterfaces: readonly PairingNetworkInterface[]
  refreshingInterfaces: boolean
  onRefreshInterfaces: () => void
  selectedLanIp: string
  onSelectLanIp: (ip: string) => void
  selectedTailscaleTarget: string
  onSelectTailscaleInterface: (address: string) => void
  customAddressDraft: string
  onCustomAddressDraftChange: (value: string) => void
  onApplyCustomAddress: () => void
  offer: ArtoriaWebQrOffer | null
  offerUse: ArtoriaOfferUse | null
  /** Opens the port to the network; only the consent button calls it. */
  onCreateNetworkLink: () => void
  qrLoading: boolean
  qrErrorMessage: string | null
  remainingSeconds: number | null
  onRegenerateQr: () => void
  onCopyWebUrl: () => void
  onCopyPairingCode: () => void
}

function extractHostHint(urlOrAddress: string | null | undefined): string | null {
  if (!urlOrAddress) {
    return null
  }
  try {
    if (urlOrAddress.includes('://')) {
      return new URL(urlOrAddress).host
    }
  } catch {
    // Fall back to raw value below.
  }
  return urlOrAddress
}

function tunnelStatusText(status: ArtoriaPublicTunnelStatus, t: Translate): string {
  if (isTunnelStopFailed(status)) {
    return t('artoria.remote.statusTunnelMayRun', 'Tunnel may still be running')
  }
  switch (status.state) {
    case 'running':
      return t('artoria.remote.statusTunnelLive', 'HTTPS 隧道已连通')
    case 'downloading':
      return t('artoria.remote.statusTunnelDownloading', '下载隧道组件中')
    case 'starting':
      return t('artoria.remote.statusTunnelStarting', '正在连接边缘节点')
    case 'stopping':
      return t('artoria.remote.statusTunnelStopping', 'Closing the tunnel')
    case 'idle':
    case 'error':
      return t('artoria.remote.statusTunnelIdle', '公网隧道待命')
  }
}

export function MobilePageContent({
  closeMobilePage,
  showMobileButton,
  toggleMobileSidebarButton,
  activeTab,
  onSelectTab,
  tunnelStatus,
  tunnelActionBusy,
  onStartTunnel,
  onStopTunnel,
  lanInterfaces,
  tailscaleInterfaces,
  refreshingInterfaces,
  onRefreshInterfaces,
  selectedLanIp,
  onSelectLanIp,
  selectedTailscaleTarget,
  onSelectTailscaleInterface,
  customAddressDraft,
  onCustomAddressDraftChange,
  onApplyCustomAddress,
  offer,
  offerUse,
  onCreateNetworkLink,
  qrLoading,
  qrErrorMessage,
  remainingSeconds,
  onRegenerateQr,
  onCopyWebUrl,
  onCopyPairingCode
}: MobilePageContentProps): React.JSX.Element {
  const t = useTranslate()
  const modeIndex = activeTab === 'tunnel' ? 0 : activeTab === 'lan' ? 1 : 2
  const linkUsable = isUsableOffer(offerUse)
  const stopFailed = isTunnelStopFailed(tunnelStatus)
  const live = activeTab === 'tunnel' ? tunnelStatus.state === 'running' && !stopFailed : linkUsable

  const statusText =
    activeTab === 'tunnel'
      ? tunnelStatusText(tunnelStatus, t)
      : !linkUsable
        ? t('artoria.remote.noLinkShown', 'No link shown')
        : activeTab === 'lan'
          ? t('artoria.remote.statusLanReady', '局域网直连就绪')
          : t('artoria.remote.statusTailscaleReady', '组网 / 自定义域名模式')

  const networkConsent = (
    <ArtoriaNetworkConsent
      address={(activeTab === 'lan' ? selectedLanIp : selectedTailscaleTarget).trim()}
      linkShown={linkUsable}
      loading={qrLoading}
      onCreateLink={onCreateNetworkLink}
    />
  )

  const hostHint =
    extractHostHint(offer?.webClientUrl) ??
    extractHostHint(tunnelStatus.publicUrl) ??
    (activeTab === 'lan' ? selectedLanIp : selectedTailscaleTarget)

  return (
    <div className="mobile-page-root art-remote-hub-root scrollbar-sleek" data-style="1">
      <div className="art-remote-stage">
        {/* Left Column: Desktop Artoria Remote Hub */}
        <div className="art-remote-main-col">
          <div className="art-remote-cap">
            <ArtStarGlyph size={13} />
            <b>{t('artoria.remote.desktopCap', '桌面端连线中枢')}</b>
            <span>
              {t('artoria.remote.desktopSubcap', '免装 App · 手机浏览器扫码即连 Artoria 工作台')}
            </span>
          </div>

          <section className="art-remote-panel art-remote-hub">
            {/* Hub Header Bar */}
            <header className="art-remote-hub-bar">
              <ArtoriaStarlightCrest size={30} />
              <div className="art-remote-hub-heading">
                <h1>
                  {t('artoria.remote.hubTitle', 'Artoria 星穹远程连线中心')}
                  <span>{t('artoria.remote.hubSubtitle', '扫码即可把指挥舱带在身边')}</span>
                </h1>
              </div>

              <div className="art-remote-hub-bar-actions">
                <span className={live ? 'art-remote-pill' : 'art-remote-pill is-gold'}>
                  <i className={live ? 'art-remote-dot is-live' : 'art-remote-dot'} aria-hidden />
                  <span>{statusText}</span>
                </span>

                <button
                  type="button"
                  className="art-remote-btn is-sm is-ghost"
                  onClick={toggleMobileSidebarButton}
                  title={t(
                    'artoria.remote.sidebarPinHint',
                    '切换左侧星图栏快捷入口（也可在设置 › 星穹远程中调整）'
                  )}
                >
                  <PanelLeft size={13} aria-hidden />
                  {showMobileButton
                    ? t('artoria.remote.hideSidebarBtn', '隐藏侧栏入口')
                    : t('artoria.remote.showSidebarBtn', '固定到侧栏')}
                </button>

                <button
                  type="button"
                  className="art-remote-btn is-sm is-ghost"
                  onClick={closeMobilePage}
                  aria-label={t('artoria.remote.closeHub', '关闭 Artoria 星穹远程连线中心')}
                >
                  <X size={14} aria-hidden />
                </button>
              </div>
            </header>

            <div className="art-remote-hub-body">
              {/* 3 Connection Mode Tabs (Style 1 Chamfered Segmented Switch) */}
              <div
                className="art-remote-modes"
                role="tablist"
                aria-label={t('artoria.remote.connectionModesLabel', '远程连接方式')}
                data-mode-idx={modeIndex}
              >
                <i aria-hidden />
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'tunnel'}
                  aria-pressed={activeTab === 'tunnel'}
                  onClick={() => onSelectTab('tunnel')}
                >
                  <Globe size={14} aria-hidden />
                  <span>{t('artoria.remote.tabTunnel', '🌐 公网随行 (HTTPS 隧道)')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'lan'}
                  aria-pressed={activeTab === 'lan'}
                  onClick={() => onSelectTab('lan')}
                >
                  <Wifi size={14} aria-hidden />
                  <span>{t('artoria.remote.tabLan', '📶 局域网直连')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'tailscale'}
                  aria-pressed={activeTab === 'tailscale'}
                  onClick={() => onSelectTab('tailscale')}
                >
                  <Shield size={14} aria-hidden />
                  <span>{t('artoria.remote.tabTailscale', '🛡️ Tailscale / 自定义域名')}</span>
                </button>
              </div>

              {/* Mode-Specific Control Strip */}
              {activeTab === 'tunnel' ? (
                <ArtoriaTunnelModeStrip
                  tunnelStatus={tunnelStatus}
                  tunnelActionBusy={tunnelActionBusy}
                  onStartTunnel={onStartTunnel}
                  onStopTunnel={onStopTunnel}
                />
              ) : activeTab === 'lan' ? (
                <ArtoriaLanModeStrip
                  interfaces={lanInterfaces}
                  selectedAddress={selectedLanIp}
                  onSelectAddress={onSelectLanIp}
                  refreshingInterfaces={refreshingInterfaces}
                  onRefreshInterfaces={onRefreshInterfaces}
                  consent={networkConsent}
                  pairingReady={offer !== null}
                />
              ) : (
                <ArtoriaTailscaleModeStrip
                  interfaces={tailscaleInterfaces}
                  selectedAddress={selectedTailscaleTarget}
                  onSelectAddress={onSelectTailscaleInterface}
                  refreshingInterfaces={refreshingInterfaces}
                  onRefreshInterfaces={onRefreshInterfaces}
                  consent={networkConsent}
                  customAddressDraft={customAddressDraft}
                  onCustomAddressDraftChange={onCustomAddressDraftChange}
                  onApplyCustomAddress={onApplyCustomAddress}
                />
              )}

              {/* QR & Direct Link Portal Card */}
              <ArtoriaRemoteQrPortalCard
                activeTab={activeTab}
                tunnelStatus={tunnelStatus}
                tunnelActionBusy={tunnelActionBusy}
                onStartTunnel={onStartTunnel}
                offer={offer}
                offerUse={offerUse}
                qrLoading={qrLoading}
                qrErrorMessage={qrErrorMessage}
                remainingSeconds={remainingSeconds}
                onRegenerateQr={onRegenerateQr}
                onCopyWebUrl={onCopyWebUrl}
                onCopyPairingCode={onCopyPairingCode}
              />

              {/* Authorized Devices & Active Sessions Panel */}
              <ArtoriaAuthorizedDevicesPanel />
            </div>
          </section>
        </div>

        {/* Right Column: Rebuilt Style 1 Artoria Mobile Command Deck Live Preview */}
        <PhoneCarousel hostHint={hostHint} />
      </div>
    </div>
  )
}
