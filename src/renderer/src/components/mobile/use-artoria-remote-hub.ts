import { useState } from 'react'
import { toast } from 'sonner'
import { useMountedRef } from '@/hooks/useMountedRef'
import { useTranslate } from '@/i18n/use-translate'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { isTailscaleOrTunnelInterface } from './artoria-remote-addresses'
import {
  formatExpiryCountdown,
  type ArtoriaOfferUse,
  type ArtoriaRemoteConnectionTab,
  type ArtoriaWebQrOffer
} from './artoria-web-offer'
import { artoriaOfferFailureText } from './artoria-web-offer-copy'
import {
  useArtoriaRemoteAddresses,
  type ArtoriaRemoteAddresses
} from './use-artoria-remote-addresses'
import { useArtoriaAuthorizedDevices } from './use-artoria-remote-status'
import { useArtoriaTunnelActions } from './use-artoria-tunnel-actions'
import { useArtoriaWebOffer, type ArtoriaOfferTarget } from './use-artoria-web-offer'

export { formatExpiryCountdown, isTailscaleOrTunnelInterface }
export type { ArtoriaRemoteConnectionTab, ArtoriaWebQrOffer }

export type ArtoriaRemoteHub = ArtoriaRemoteAddresses & {
  activeTab: ArtoriaRemoteConnectionTab
  setActiveTab: (tab: ArtoriaRemoteConnectionTab) => void
  tunnelStatus: ArtoriaPublicTunnelStatus
  tunnelActionBusy: boolean
  handleStartTunnel: () => Promise<void>
  handleStopTunnel: () => Promise<void>
  offer: ArtoriaWebQrOffer | null
  offerUse: ArtoriaOfferUse | null
  qrLoading: boolean
  qrErrorMessage: string | null
  remainingSeconds: number | null
  /** Opens the port on every network interface. Only an explicit click may call this. */
  createNetworkLink: () => Promise<void>
  regenerateQr: () => Promise<void>
  copyWebClientUrl: () => Promise<void>
  copyArtoriaPairingCode: () => Promise<void>
}

// Starting the tunnel was the consent, and it stays on loopback, so its link needs no second click.
function tunnelTarget(status: ArtoriaPublicTunnelStatus): ArtoriaOfferTarget | null {
  return status.state === 'running' && !status.errorCode && status.publicUrl
    ? {
        key: `tunnel ${status.publicUrl}`,
        automatic: true,
        request: { usePublicTunnel: true }
      }
    : null
}

function networkTarget(tab: 'lan' | 'tailscale', address: string): ArtoriaOfferTarget | null {
  return address
    ? { key: `${tab} ${address}`, automatic: false, request: { address, reach: 'network' } }
    : null
}

export function useArtoriaRemoteHub(): ArtoriaRemoteHub {
  const t = useTranslate()
  const mountedRef = useMountedRef()
  const [activeTab, setActiveTab] = useState<ArtoriaRemoteConnectionTab>('tunnel')
  const tunnel = useArtoriaTunnelActions()
  const addresses = useArtoriaRemoteAddresses()
  const devices = useArtoriaAuthorizedDevices()

  const target =
    activeTab === 'tunnel'
      ? tunnelTarget(tunnel.tunnelStatus)
      : networkTarget(
          activeTab,
          (activeTab === 'lan' ? addresses.selectedLanIp : addresses.selectedTailscaleTarget).trim()
        )
  const { offer, use, remainingSeconds, loading, failure, request } = useArtoriaWebOffer(
    target,
    devices
  )

  const regenerateQr = async (): Promise<void> => {
    if ((await request({ rotate: true })) === 'shown') {
      toast.success(
        t(
          'artoria.remote.linkReplaced',
          'New link created. Links made here earlier that no device used stopped working. A device that already connected keeps its access until you revoke it below.'
        )
      )
    }
  }

  const copyText = async (text: string | undefined, copied: string): Promise<void> => {
    if (!text) {
      return
    }
    const ok = await window.api.ui.writeClipboardText(text).then(
      () => true,
      () => false
    )
    if (!mountedRef.current) {
      return
    }
    if (ok) {
      toast.success(copied)
    } else {
      toast.error(t('artoria.remote.copyFailed', '复制失败，请手动复制链接'))
    }
  }

  return {
    ...addresses,
    ...tunnel,
    activeTab,
    setActiveTab,
    offer,
    offerUse: use,
    qrLoading: loading,
    qrErrorMessage: failure ? artoriaOfferFailureText(failure, t) : null,
    remainingSeconds,
    createNetworkLink: async () => {
      if (activeTab !== 'tunnel') {
        await request()
      }
    },
    regenerateQr,
    copyWebClientUrl: () =>
      copyText(offer?.webClientUrl, t('artoria.remote.webUrlCopied', '网页直连链接已复制到剪贴板')),
    copyArtoriaPairingCode: () =>
      copyText(
        offer?.artoriaPairingUrl || offer?.pairingUrl,
        t('artoria.remote.pairingCodeCopied', '配对码 (artoria://) 已复制')
      )
  }
}
