import type React from 'react'
import { Loader2, Square, Zap } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { artoriaTunnelErrorText, isTunnelStopFailed } from './artoria-tunnel-copy'

type ArtoriaTunnelModeStripProps = {
  tunnelStatus: ArtoriaPublicTunnelStatus
  tunnelActionBusy: boolean
  onStartTunnel: () => void
  onStopTunnel: () => void
}

export function ArtoriaTunnelModeStrip({
  tunnelStatus,
  tunnelActionBusy,
  onStartTunnel,
  onStopTunnel
}: ArtoriaTunnelModeStripProps): React.JSX.Element {
  const t = useTranslate()
  const { state } = tunnelStatus
  const stopFailed = isTunnelStopFailed(tunnelStatus)
  const running = state === 'running'
  const stopping = state === 'stopping'
  const downloading = state === 'downloading'
  const starting = state === 'starting'
  const errorText = state === 'error' || stopFailed ? artoriaTunnelErrorText(tunnelStatus, t) : null

  const heading = stopFailed
    ? t('artoria.remote.tunnelMayRunHeading', 'The public tunnel may still be running')
    : stopping
      ? t('artoria.remote.tunnelStoppingHeading', 'Closing the public tunnel…')
      : running
        ? t('artoria.remote.tunnelActiveHeading', '公网 HTTPS 隧道运行中')
        : t('artoria.remote.tunnelTitle', '免公网 IP · 4G/5G 与任意 Wi‑Fi 均可直连')

  return (
    <div className="art-remote-panel art-remote-mode-strip">
      <div className="art-remote-mode-strip-main">
        <div className="art-remote-mode-strip-info">
          <b>{heading}</b>
          {(running || stopping) && tunnelStatus.publicUrl ? (
            <span className="art-remote-tunnel-badge" data-testid="public-tunnel-url-badge">
              <i className={running ? 'art-remote-dot is-live' : 'art-remote-dot'} aria-hidden />
              {tunnelStatus.publicUrl}
            </span>
          ) : (
            <small>
              {t(
                'artoria.remote.tunnelDesc',
                '基于 Cloudflare Quick Tunnel 建立加密 HTTPS 入口，载荷全程受本地 X25519 端到端密钥保护。'
              )}
            </small>
          )}
        </div>

        {running || stopping ? (
          <button
            type="button"
            className="art-remote-btn is-danger is-sm"
            disabled={tunnelActionBusy || stopping}
            onClick={onStopTunnel}
          >
            {stopping ? (
              <Loader2 size={12} className="animate-spin" aria-hidden />
            ) : (
              <Square size={12} aria-hidden />
            )}
            {stopFailed
              ? t('artoria.remote.retryStopTunnelBtn', 'Try closing again')
              : t('artoria.remote.stopTunnelBtn', '关闭隧道')}
          </button>
        ) : (
          <button
            type="button"
            className="art-remote-btn is-cta"
            disabled={tunnelActionBusy || downloading || starting}
            onClick={onStartTunnel}
          >
            {tunnelActionBusy || downloading || starting ? (
              <Loader2 size={14} className="animate-spin" aria-hidden />
            ) : (
              <Zap size={14} aria-hidden />
            )}
            {downloading
              ? t('artoria.remote.downloadingPctBtn', '下载组件 {{pct}}%', {
                  pct: tunnelStatus.downloadProgressPercent ?? 0
                })
              : starting
                ? t('artoria.remote.startingBtn', '正在建立隧道…')
                : t('artoria.remote.startTunnelBtn', '一键启动 HTTPS 隧道')}
          </button>
        )}
      </div>

      {downloading ? (
        <div className="art-remote-progress-wrap">
          <div className="art-remote-progress-bar">
            <b
              style={{
                width: `${Math.max(6, Math.min(100, tunnelStatus.downloadProgressPercent ?? 10))}%`
              }}
            />
          </div>
          <small>
            {t(
              'artoria.remote.firstDownloadNote',
              '首次使用正在自动获取官方 cloudflared 安全隧道客户端 ({{pct}}%)…',
              { pct: tunnelStatus.downloadProgressPercent ?? 0 }
            )}
          </small>
        </div>
      ) : null}

      {errorText ? (
        <div className="art-remote-error-banner" role="alert">
          {errorText}
        </div>
      ) : null}
    </div>
  )
}
