import { useState } from 'react'
import type React from 'react'
import {
  Laptop,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Unplug
} from 'lucide-react'
import { toast } from 'sonner'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import type { AuthorizedDevicesSnapshot } from './artoria-authorized-devices'
import {
  useArtoriaAuthorizedDevices,
  type AuthorizedRemoteDevice
} from './use-artoria-remote-status'

function unreadListText(
  { devices, loaded, unread }: Pick<AuthorizedDevicesSnapshot, 'devices' | 'loaded' | 'unread'>,
  t: Translate
): string {
  if (unread === 'part') {
    return t(
      'artoria.remote.devicesPartlyUnread',
      'Part of the device list could not be read, so it could not be updated. Devices missing here may still have access.'
    )
  }
  return loaded || devices.length > 0
    ? t(
        'artoria.remote.devicesOutdated',
        'The device list could not be updated. This is the last list Artoria could read, so a device may be missing.'
      )
    : t(
        'artoria.remote.devicesUnreadable',
        'The device list could not be read. Devices may still have access.'
      )
}

export function ArtoriaAuthorizedDevicesPanel(): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const { devices, loaded, loading, unread, refresh, revoke } = useArtoriaAuthorizedDevices()
  const [revokingIds, setRevokingIds] = useState<readonly string[]>([])

  const handleRevoke = async (device: AuthorizedRemoteDevice): Promise<void> => {
    if (revokingIds.includes(device.deviceId)) {
      return
    }
    setRevokingIds((prev) => [...prev, device.deviceId])
    try {
      const ok = await revoke(device)
      if (ok) {
        toast.success(
          t('artoria.remote.deviceRevoked', '已断开 {{name}} 并吊销访问星钥', {
            name: device.name
          })
        )
      } else {
        toast.error(t('artoria.remote.deviceRevokeFailed', '吊销设备失败，请重试'))
      }
    } finally {
      setRevokingIds((prev) => prev.filter((id) => id !== device.deviceId))
    }
  }

  return (
    <div className="art-remote-panel art-remote-devices-card">
      <div className="art-remote-card-head">
        <span className="art-remote-card-title">
          {t('artoria.remote.authorizedDevicesTitle', '已授权设备与活跃会话')}
        </span>
        {loaded ? (
          <span className="art-remote-pill is-gold">
            {t('artoria.remote.authorizedCount', '{{count}} 台已授权', { count: devices.length })}
          </span>
        ) : null}
      </div>

      {unread ? (
        <div className="art-remote-mode-strip-main" role="alert">
          <div className="art-remote-error-banner" style={{ flex: '1 1 260px' }}>
            {unreadListText({ devices, loaded, unread }, t)}
          </div>
          <button
            type="button"
            className="art-remote-btn is-sm"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : undefined} aria-hidden />
            {t('artoria.remote.retryDevicesBtn', 'Try again')}
          </button>
        </div>
      ) : null}

      {devices.length === 0 ? (
        unread || (!loaded && !loading) ? null : (
          <div className="art-remote-empty-devices">
            {loaded
              ? t(
                  'artoria.remote.noAuthorizedDevices',
                  '暂无已配对的手机或远程浏览器 · 扫码后设备将实时显示在此处，随时可一键吊销'
                )
              : t('artoria.remote.devicesLoading', 'Reading the device list…')}
          </div>
        )
      ) : (
        <ul className="art-remote-device-list">
          {devices.map((device) => {
            const isRevoking = revokingIds.includes(device.deviceId)
            const DeviceIcon = device.kind === 'web' ? Laptop : Smartphone
            const pairedDate = new Date(device.pairedAt).toLocaleString(intlLocale, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })
            const lastSeenDate =
              device.lastSeenAt !== null
                ? new Date(device.lastSeenAt).toLocaleString(intlLocale, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : t('artoria.remote.awaitingFirstConnect', '待首次连线')

            return (
              <li key={device.deviceId} className="art-remote-panel is-hoverable art-remote-device">
                <span className="art-remote-device-ico" aria-hidden>
                  <DeviceIcon size={17} strokeWidth={1.7} />
                </span>
                <div className="art-remote-device-body">
                  <div className="art-remote-device-title-row">
                    <b>{device.name}</b>
                    {device.usesLegacyEncryption ? (
                      <span className="art-remote-e2ee-tag is-warn">
                        <ShieldAlert size={11} aria-hidden />
                        {t('artoria.remote.legacyE2ee', '旧版加密')}
                      </span>
                    ) : (
                      <span className="art-remote-e2ee-tag">
                        <ShieldCheck size={11} aria-hidden />
                        E2EE
                      </span>
                    )}
                  </div>
                  <small className="art-remote-device-meta">
                    <i
                      className={
                        device.lastSeenAt !== null ? 'art-remote-dot is-live' : 'art-remote-dot'
                      }
                      aria-hidden
                    />
                    <span>
                      {t('artoria.remote.pairedAtLabel', '配对')}: {pairedDate}
                    </span>
                    <span aria-hidden>·</span>
                    <span>
                      {t('artoria.remote.lastSeenLabel', '活跃')}: {lastSeenDate}
                    </span>
                  </small>
                </div>
                <button
                  type="button"
                  className="art-remote-btn is-danger is-sm"
                  disabled={isRevoking}
                  onClick={() => void handleRevoke(device)}
                >
                  {isRevoking ? (
                    <Loader2 size={12} className="animate-spin" aria-hidden />
                  ) : (
                    <Unplug size={12} aria-hidden />
                  )}
                  {t('artoria.remote.revokeDeviceBtn', '断开并吊销')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
