import { app, BrowserWindow } from 'electron'
import type { RuntimePairingReach } from '../../shared/remote-runtime/pairing/runtime-pairing-reach'
import type { ArtoriaPublicTunnelStatus } from '../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { getCanonicalUserDataPath } from '../persistence/loading-store/user-data-path'
import { ArtoriaTunnelManager } from '../remote-tunnel/artoria-tunnel-manager'
import {
  encodeMobilePairingQr,
  type MobilePairingQrResult
} from '../runtime/rpc/server/pairing/mobile-pairing-qr'
import type { DefaultRouteInterfaceLookup } from '../runtime/rpc/server/pairing/network/pairing-network-interfaces'
import { getWebSocketPort } from '../runtime/rpc/server/pairing/network/windows-mobile-firewall'
import { RUNTIME_PAIRING_OFFER_TTL_MS } from '../runtime/rpc/server/pairing/pairing-offer-expiry'
import { requestRuntimePairingOffer } from '../runtime/rpc/server/pairing/pairing-offer-requests'
import type { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import type { IpcHandleRegistrar } from './lazy-ipc-handle-group'

export type MobileWebPairingDependencies = {
  encodePairingQr?: (pairingUrl: string) => Promise<MobilePairingQrResult>
  getDefaultRouteInterfaceNames: DefaultRouteInterfaceLookup
  tunnelManager?: ArtoriaTunnelManager
  broadcastPublicTunnelStatus?: (status: ArtoriaPublicTunnelStatus) => void
  registerWillQuit?: (cleanup: () => void) => void
}

type WebPairingRequest = {
  address?: string
  rotate?: boolean
  reach?: RuntimePairingReach
  usePublicTunnel?: boolean
}

function broadcastTunnelStatusToWindows(status: ArtoriaPublicTunnelStatus): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send('mobile:publicTunnelStatusChanged', status)
    }
  }
}

/** Links that open Artoria in another device's browser, and the public tunnel that can carry them. */
export function registerMobileWebPairingHandlers(
  rpcServer: OrcaRuntimeRpcServer,
  dependencies: MobileWebPairingDependencies,
  ipc: IpcHandleRegistrar
): void {
  const tunnelManager =
    dependencies.tunnelManager ??
    new ArtoriaTunnelManager({ userDataPath: getCanonicalUserDataPath() })
  const registerWillQuit =
    dependencies.registerWillQuit ??
    ((cleanup: () => void) => {
      app.on('will-quit', cleanup)
      // An in-app restart ends in app.exit, which skips will-quit.
      process.once('exit', cleanup)
    })

  tunnelManager.onStatusChanged(
    dependencies.broadcastPublicTunnelStatus ?? broadcastTunnelStatusToWindows
  )
  registerWillQuit(() => {
    tunnelManager.dispose()
  })
  rpcServer.setPublicTunnelReader(() => tunnelManager.getStatus())

  const requestNetworkOffer = async (
    args: WebPairingRequest | undefined
  ): ReturnType<typeof requestRuntimePairingOffer> => {
    const direct = await requestRuntimePairingOffer(
      rpcServer,
      {
        address: args?.address,
        rotate: args?.rotate,
        reach: args?.reach,
        offerTtlMs: RUNTIME_PAIRING_OFFER_TTL_MS
      },
      dependencies.getDefaultRouteInterfaceNames
    )
    return direct.available ? rpcServer.withTestRelayInvite(direct) : direct
  }

  ipc.handle('mobile:getWebPairingQR', async (_event, args?: WebPairingRequest) => {
    // First, because a network offer opens the port on every interface before it answers.
    if (!rpcServer.servesWebClient()) {
      return {
        available: false as const,
        reason: 'web_client_unavailable',
        guidance: 'The Artoria web client bundle is not available on this host.'
      }
    }
    const tunnel = tunnelManager.getStatus()
    const tunnelUrl = tunnel.state === 'running' && !tunnel.errorCode ? tunnel.publicUrl : null
    if (args?.usePublicTunnel && !tunnelUrl) {
      return {
        available: false as const,
        reason: 'tunnel_not_running',
        guidance: 'Start the Artoria public HTTPS tunnel first.'
      }
    }
    // Keep the local socket bound as-is without forcing LAN firewall widening for outbound tunnel access.
    const offer = args?.usePublicTunnel
      ? rpcServer.createPairingOffer({
          address: tunnelUrl,
          rotate: args.rotate,
          name: 'Artoria Remote Web',
          scope: 'runtime',
          reach: 'this-computer',
          offerTtlMs: RUNTIME_PAIRING_OFFER_TTL_MS
        })
      : await requestNetworkOffer(args)

    if (!offer.available) {
      return {
        available: false as const,
        ...(offer.reason ? { reason: offer.reason } : {}),
        ...(offer.guidance ? { guidance: offer.guidance } : {})
      }
    }
    if (!offer.webClientUrl) {
      return { available: false as const, reason: 'web_client_unavailable' }
    }

    const qr = await (dependencies.encodePairingQr ?? encodeMobilePairingQr)(offer.webClientUrl)
    const artoriaPairingUrl = offer.pairingUrl.replace(/^orca:\/\//i, 'artoria://')

    return {
      available: true as const,
      qrDataUrl: qr.ok ? qr.qrDataUrl : null,
      qrSize: qr.ok ? qr.qrSize : null,
      ...(!qr.ok ? { qrError: qr.reason } : {}),
      webClientUrl: offer.webClientUrl,
      pairingUrl: offer.pairingUrl,
      artoriaPairingUrl,
      endpoint: offer.endpoint,
      deviceId: offer.deviceId,
      expiresAt: offer.offerExpiresAt
    }
  })

  ipc.handle('mobile:getPublicTunnelStatus', (): ArtoriaPublicTunnelStatus =>
    tunnelManager.getStatus()
  )

  ipc.handle('mobile:startPublicTunnel', (): Promise<ArtoriaPublicTunnelStatus> =>
    tunnelManager.start(getWebSocketPort(rpcServer.getWebSocketEndpoint()))
  )

  ipc.handle('mobile:stopPublicTunnel', (): Promise<ArtoriaPublicTunnelStatus> =>
    tunnelManager.stop()
  )
}
