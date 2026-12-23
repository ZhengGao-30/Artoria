import type { DesktopPairingConnectionSource } from '../../../../../shared/remote-runtime/pairing/desktop-pairing-notification'
import type { ArtoriaPublicTunnelStatus } from '../../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import type { MobileSocketTransportMetadata } from '../../mobile/mobile-socket-wiring'

type PublicTunnel = Pick<ArtoriaPublicTunnelStatus, 'state' | 'publicUrl'>

export type PublicTunnelReader = () => PublicTunnel

/** What the pairing notice says about a connection. Only a label: it must never grant anything. */
export function pairingNoticeSource(
  connection: MobileSocketTransportMetadata,
  tunnel: PublicTunnel | null
): DesktopPairingConnectionSource {
  if (connection.transport === 'relay') {
    return 'relay'
  }
  if (connection.sourceClass !== 'loopback') {
    return connection.sourceClass ?? 'private'
  }
  // cloudflared runs on this computer, so everyone who comes through it arrives from loopback.
  const tunnelUrl = tunnel?.publicUrl ?? null
  if (
    connection.hasCloudflareHeader ||
    (tunnelUrl !== null && connection.upgradeOrigin === tunnelUrl)
  ) {
    return 'public-tunnel'
  }
  // `running` also covers a tunnel that could not be stopped.
  return tunnel?.state === 'running' || tunnel?.state === 'stopping'
    ? 'loopback-or-tunnel'
    : 'loopback'
}
