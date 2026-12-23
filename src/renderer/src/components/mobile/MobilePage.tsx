import { useCallback } from 'react'
import type React from 'react'
import '@/assets/mobile-page.css'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { MobilePageContent } from './MobilePageContent'
import { useArtoriaRemoteHub } from './use-artoria-remote-hub'
import { useMobilePageEscape } from './use-mobile-page-escape'

export default function MobilePage(): React.JSX.Element {
  const closeMobilePage = useAppStore((s) => s.closeMobilePage)
  const showMobileButton = useAppStore((s) => s.settings?.showMobileButton === true)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const hub = useArtoriaRemoteHub()

  const toggleMobileSidebarButton = useCallback(() => {
    const nextShowMobileButton = !showMobileButton
    void updateSettings({ showMobileButton: nextShowMobileButton })
    if (!nextShowMobileButton) {
      toast.message(
        translate(
          'artoria.remote.configureInSettingsToast',
          '可在 设置 › 星穹远程 中随时重新开启侧栏入口。'
        )
      )
    }
  }, [showMobileButton, updateSettings])

  useMobilePageEscape(closeMobilePage)

  return (
    <MobilePageContent
      closeMobilePage={closeMobilePage}
      showMobileButton={showMobileButton}
      toggleMobileSidebarButton={toggleMobileSidebarButton}
      activeTab={hub.activeTab}
      onSelectTab={hub.setActiveTab}
      tunnelStatus={hub.tunnelStatus}
      tunnelActionBusy={hub.tunnelActionBusy}
      onStartTunnel={() => void hub.handleStartTunnel()}
      onStopTunnel={() => void hub.handleStopTunnel()}
      lanInterfaces={hub.lanInterfaces}
      tailscaleInterfaces={hub.tailscaleInterfaces}
      refreshingInterfaces={hub.refreshingInterfaces}
      onRefreshInterfaces={() => void hub.refreshInterfaces()}
      selectedLanIp={hub.selectedLanIp}
      onSelectLanIp={hub.setSelectedLanIp}
      selectedTailscaleTarget={hub.selectedTailscaleTarget}
      onSelectTailscaleInterface={hub.selectTailscaleInterface}
      customAddressDraft={hub.customAddressDraft}
      onCustomAddressDraftChange={hub.setCustomAddressDraft}
      onApplyCustomAddress={hub.applyCustomAddress}
      offer={hub.offer}
      offerUse={hub.offerUse}
      onCreateNetworkLink={() => void hub.createNetworkLink()}
      qrLoading={hub.qrLoading}
      qrErrorMessage={hub.qrErrorMessage}
      remainingSeconds={hub.remainingSeconds}
      onRegenerateQr={() => void hub.regenerateQr()}
      onCopyWebUrl={() => void hub.copyWebClientUrl()}
      onCopyPairingCode={() => void hub.copyArtoriaPairingCode()}
    />
  )
}
