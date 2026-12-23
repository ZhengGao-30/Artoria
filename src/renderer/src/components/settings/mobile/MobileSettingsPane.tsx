import { Radio } from 'lucide-react'
import { Button } from '../../ui/button'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { MobilePane } from './MobilePane'
import { RemoteMobilePairingPane } from './pairing/RemoteMobilePairingPane'
import { SettingsHostScopeUnavailableNotice } from '../host-scope/SettingsHostScopePicker'
import {
  LOCAL_SETTINGS_HOST_SCOPE,
  type SettingsHostScope
} from '../host-scope/settings-host-scope'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import {
  getMobileOverviewSearchEntry,
  getMobileSidebarShortcutSearchEntry
} from './mobile-settings-search'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { MobileRelayBetaNotice } from '../../mobile/pairing/MobileRelayBetaNotice'

export function MobileSettingsPane({
  hostScope = LOCAL_SETTINGS_HOST_SCOPE
}: {
  hostScope?: SettingsHostScope
}): React.JSX.Element {
  const t = useTranslate()
  const showMobileButton = useAppStore((s) => s.settings?.showMobileButton === true)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const openMobilePage = useAppStore((s) => s.openMobilePage)
  const isDesktop = !isPairedWebClientWindow()
  const remoteEnvironmentId =
    hostScope.target.kind === 'environment' && isDesktop ? hostScope.target.environmentId : null

  return (
    <div className="space-y-8">
      <SettingsGroup>
        <SearchableSetting
          title={t(
            'auto.components.settings.MobileSettingsPane.e7a3ae8c4e',
            'Artoria Remote · 星穹远程'
          )}
          description={t(
            'auto.components.settings.MobileSettingsPane.174f4a3c6d',
            'Connect your phone or remote browser directly via QR scan with X25519 end-to-end encryption.'
          )}
          keywords={getMobileOverviewSearchEntry().keywords}
          className="py-3"
        >
          <div className="space-y-3 text-xs text-muted-foreground">
            <p>
              {t(
                'artoria.remote.settingsOverviewBody',
                'No App Store or APK installation required. Scan a pairing QR from Safari or Chrome over Public HTTPS Tunnel, LAN, or Tailscale.'
              )}
            </p>
            {isDesktop ? (
              <div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openMobilePage()}
                  data-testid="open-artoria-remote-hub-btn"
                >
                  <Radio className="size-3.5" aria-hidden />
                  {t('artoria.remote.openHubFromSettings', '打开 Artoria 星穹远程连线中心')}
                </Button>
              </div>
            ) : null}
            <MobileRelayBetaNotice />
          </div>
        </SearchableSetting>

        <SearchableSetting
          title={t(
            'auto.components.settings.MobileSettingsPane.49089c92b3',
            'Show Artoria Remote Button'
          )}
          description={t(
            'auto.components.settings.MobileSettingsPane.682293cadf',
            'Show the Artoria Remote button at the top of the left sidebar.'
          )}
          keywords={getMobileSidebarShortcutSearchEntry().keywords}
        >
          <SettingsSwitchRow
            label={t(
              'auto.components.settings.MobileSettingsPane.49089c92b3',
              'Show Artoria Remote Button'
            )}
            description={t(
              'auto.components.settings.MobileSettingsPane.d4f2b65f30',
              'Show the Artoria Remote shortcut in the sidebar.'
            )}
            checked={showMobileButton}
            onChange={() => updateSettings({ showMobileButton: !showMobileButton })}
          />
        </SearchableSetting>
      </SettingsGroup>

      <SettingsGroup>
        {remoteEnvironmentId !== null ? (
          !hostScope.available ? (
            <div className="py-4">
              <SettingsHostScopeUnavailableNotice />
            </div>
          ) : (
            <RemoteMobilePairingPane
              key={remoteEnvironmentId}
              environmentId={remoteEnvironmentId}
            />
          )
        ) : (
          <MobilePane />
        )}
      </SettingsGroup>
    </div>
  )
}
