import type React from 'react'
import {
  Copy,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Zap
} from 'lucide-react'
import { ArtStarGlyph } from '@/app-shell/chrome/ArtStarGlyph'
import { useTranslate } from '@/i18n/use-translate'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { ArtoriaStarlightCrest } from './ArtoriaStarlightCrest'
import { isTunnelStopFailed } from './artoria-tunnel-copy'
import {
  formatExpiryCountdown,
  isPlainHttpLink,
  isUsableOffer,
  type ArtoriaOfferUse,
  type ArtoriaRemoteConnectionTab,
  type ArtoriaWebQrOffer
} from './artoria-web-offer'

type ArtoriaRemoteQrPortalCardProps = {
  activeTab: ArtoriaRemoteConnectionTab
  tunnelStatus: ArtoriaPublicTunnelStatus
  tunnelActionBusy: boolean
  onStartTunnel: () => void
  offer: ArtoriaWebQrOffer | null
  offerUse: ArtoriaOfferUse | null
  qrLoading: boolean
  qrErrorMessage: string | null
  remainingSeconds: number | null
  onRegenerateQr: () => void
  onCopyWebUrl: () => void
  onCopyPairingCode: () => void
}

export function ArtoriaRemoteQrPortalCard({
  activeTab,
  tunnelStatus,
  tunnelActionBusy,
  onStartTunnel,
  offer,
  offerUse,
  qrLoading,
  qrErrorMessage,
  remainingSeconds,
  onRegenerateQr,
  onCopyWebUrl,
  onCopyPairingCode
}: ArtoriaRemoteQrPortalCardProps): React.JSX.Element {
  const t = useTranslate()
  const countdownText = formatExpiryCountdown(remainingSeconds)
  // A link that no longer lets anyone in must not look ready to scan or copy.
  const link = isUsableOffer(offerUse) ? offer : null
  const usedUp = offerUse === 'used-up'
  // A local network address never has https, so its warning comes before the link does.
  const plainHttp = offer ? isPlainHttpLink(offer.webClientUrl) : activeTab === 'lan'
  const stopFailed = isTunnelStopFailed(tunnelStatus)
  const waitingForTunnel =
    activeTab === 'tunnel' && (tunnelStatus.state !== 'running' || stopFailed)
  // Not "no link yet": one that was handed out earlier can still work.
  const noLinkText = !waitingForTunnel
    ? t('artoria.remote.noLinkShown', 'No link shown')
    : stopFailed
      ? t('artoria.remote.statusTunnelMayRun', 'Tunnel may still be running')
      : tunnelStatus.state === 'stopping'
        ? t('artoria.remote.statusTunnelStopping', 'Closing the tunnel')
        : t('artoria.remote.awaitingTunnelUrl', '等待公网 HTTPS 隧道启动…')
  const tunnelBusy =
    tunnelActionBusy ||
    tunnelStatus.state === 'downloading' ||
    tunnelStatus.state === 'starting' ||
    tunnelStatus.state === 'stopping'

  return (
    <div className="art-remote-portal-grid">
      {/* Left: Chamfered Starlight QR Frame */}
      <div className="art-remote-panel is-hoverable art-remote-qr-card">
        <div className="art-remote-qr-frame">
          <i className="art-remote-br is-tl" aria-hidden />
          <i className="art-remote-br is-tr" aria-hidden />
          <i className="art-remote-br is-br" aria-hidden />
          <i className="art-remote-br is-bl" aria-hidden />
          <div className="art-remote-qr-plate">
            {link?.qrDataUrl ? (
              <>
                <img
                  src={link.qrDataUrl}
                  alt={t('artoria.remote.qrAlt', 'Artoria 星穹远程配对二维码')}
                  className={qrLoading ? 'art-remote-qr-img is-loading' : 'art-remote-qr-img'}
                />
                <span className="art-remote-qr-center-mark" aria-hidden>
                  <ArtoriaStarlightCrest size={26} />
                </span>
              </>
            ) : waitingForTunnel ? (
              <div className="art-remote-qr-placeholder">
                <Globe size={28} strokeWidth={1.6} aria-hidden />
                <span>
                  {tunnelStatus.state === 'downloading'
                    ? t('artoria.remote.downloadingTunnel', '正在下载安全隧道组件 {{pct}}%…', {
                        pct: tunnelStatus.downloadProgressPercent ?? 0
                      })
                    : tunnelStatus.state === 'starting'
                      ? t('artoria.remote.startingTunnel', '正在建立 HTTPS 边缘隧道…')
                      : stopFailed
                        ? t(
                            'artoria.remote.tunnelStopFailedPrompt',
                            'The tunnel could not be closed. Try closing it again first.'
                          )
                        : tunnelStatus.state === 'stopping'
                          ? t('artoria.remote.tunnelStoppingHeading', 'Closing the public tunnel…')
                          : t(
                              'artoria.remote.tunnelPrompt',
                              '开启公网隧道后自动签发扫码直连二维码'
                            )}
                </span>
                {!tunnelBusy && !stopFailed ? (
                  <button
                    type="button"
                    className="art-remote-btn is-cta is-sm"
                    onClick={onStartTunnel}
                  >
                    <Zap size={13} aria-hidden />
                    {t('artoria.remote.startTunnelCta', '开启公网隧道')}
                  </button>
                ) : null}
              </div>
            ) : qrLoading ? (
              <div className="art-remote-qr-placeholder">
                <Loader2 size={24} className="animate-spin" aria-hidden />
                <span>{t('artoria.remote.generatingQr', '正在签发星钥…')}</span>
              </div>
            ) : (
              <div className="art-remote-qr-placeholder">
                <QrCode size={28} strokeWidth={1.6} aria-hidden />
                <span>
                  {qrErrorMessage ??
                    (activeTab === 'tunnel' || usedUp
                      ? t('artoria.remote.refreshLinkPrompt', 'Refresh to get a new link.')
                      : t(
                          'artoria.remote.createLinkPrompt',
                          'Choose an address, then create a link above.'
                        ))}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="art-remote-qr-meta">
          <span className="art-remote-ttl" data-testid="artoria-remote-link-use">
            <ArtStarGlyph size={12} />
            {offerUse === 'in-use' ? (
              t('artoria.remote.linkInUse', 'In use, revoke to disable')
            ) : usedUp ? (
              t('artoria.remote.linkUsedUp', 'Already used. Refresh to get a new link.')
            ) : offerUse === 'expired' ? (
              t(
                'artoria.remote.linkExpired',
                'Expired. A device that already connected keeps its access until you revoke it below.'
              )
            ) : offerUse === 'ended' ? (
              t('artoria.remote.linkEnded', 'This link no longer works')
            ) : !offer ? (
              noLinkText
            ) : countdownText ? (
              <>
                {t('artoria.remote.keyTtl', '星钥有效')} <b>{countdownText}</b>
              </>
            ) : (
              t('artoria.remote.linkUnused', 'Not used yet')
            )}
          </span>
        </div>

        <button
          type="button"
          className="art-remote-btn"
          disabled={waitingForTunnel || qrLoading || (activeTab !== 'tunnel' && !link && !usedUp)}
          onClick={onRegenerateQr}
        >
          <RefreshCw size={13} className={qrLoading ? 'animate-spin' : undefined} aria-hidden />
          {t('artoria.remote.refreshQr', '刷新二维码')}
        </button>
      </div>

      {/* Right: Direct Link & Pairing URL Card */}
      <div className="art-remote-panel is-hoverable art-remote-link-card">
        <div className="art-remote-card-head">
          <span className="art-remote-card-title">
            {plainHttp ? <ShieldAlert size={13} aria-hidden /> : <Lock size={13} aria-hidden />}
            {t('artoria.remote.directPortalTitle', '网页直连传送门 · 免装 App')}
          </span>
          <span className={plainHttp ? 'art-remote-pill is-gold' : 'art-remote-pill'}>
            <i className={plainHttp ? 'art-remote-dot' : 'art-remote-dot is-live'} aria-hidden />
            {plainHttp ? t('artoria.remote.plainHttpBadge', 'Not https') : 'X25519 E2EE'}
          </span>
        </div>

        <div className="art-remote-url-box" data-testid="artoria-remote-web-url">
          {plainHttp ? (
            <ShieldAlert size={13} style={{ flex: 'none', color: 'var(--ar-gold)' }} aria-hidden />
          ) : (
            <Lock size={13} className="art-remote-url-lock" aria-hidden />
          )}
          <span>{link?.webClientUrl ?? noLinkText}</span>
        </div>

        <div className="art-remote-action-row">
          <button
            type="button"
            className="art-remote-btn is-cta"
            disabled={!link?.webClientUrl}
            onClick={onCopyWebUrl}
          >
            <Copy size={13} aria-hidden />
            {t('artoria.remote.copyWebLink', '复制网页直连链接')}
          </button>
          <button
            type="button"
            className="art-remote-btn"
            disabled={!link}
            onClick={onCopyPairingCode}
          >
            <KeyRound size={13} aria-hidden />
            {t('artoria.remote.copyArtoriaCode', '复制配对码 (artoria://)')}
          </button>
        </div>

        <div className="art-remote-instruction-badge">
          {plainHttp ? (
            <ShieldAlert size={14} style={{ flex: 'none', marginTop: 2 }} aria-hidden />
          ) : (
            <ArtStarGlyph size={13} />
          )}
          <span>
            {plainHttp
              ? t(
                  'artoria.remote.plainHttpWarning',
                  'This address uses plain http, so someone on the same network could change the page and take over the link. Use the link only on a network you trust. For other networks, use the public tunnel, which is https.'
                )
              : t(
                  'artoria.remote.scanInstruction',
                  '手机相机 / Safari / Chrome 扫码即用 · X25519 端到端加密 · 支持添加到主屏幕全屏运行'
                )}
          </span>
        </div>
      </div>
    </div>
  )
}
