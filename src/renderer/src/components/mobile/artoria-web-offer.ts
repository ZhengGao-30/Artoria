import { isTailscaleEndpoint } from '../../../../shared/remote-runtime/remote-runtime-tailscale-hint'
import type { AuthorizedDevicesSnapshot } from './artoria-authorized-devices'

export type ArtoriaRemoteConnectionTab = 'tunnel' | 'lan' | 'tailscale'

export type ArtoriaWebQrOffer = {
  qrDataUrl: string | null
  qrSize: number | null
  qrError?: 'encoding_failed'
  webClientUrl: string
  pairingUrl: string
  artoriaPairingUrl: string
  endpoint: string
  deviceId: string
  expiresAt: number | null
}

/** `in-use`: a device connected with it, so only revoking that device ends its access.
 *  `used-up`: a device connected and took its place, so it lets nobody else in.
 *  `ended`: Artoria no longer knows the link, because it was revoked or replaced. */
export type ArtoriaOfferUse = 'unused' | 'in-use' | 'used-up' | 'expired' | 'ended'

/** Its page can be changed on the way to the browser. Tailscale encrypts the connection itself. */
export function isPlainHttpLink(webClientUrl: string): boolean {
  return !/^https:/i.test(webClientUrl) && !isTailscaleEndpoint(webClientUrl)
}

/** True while someone holding the link can still get in with it. */
export function isUsableOffer(use: ArtoriaOfferUse | null): boolean {
  return use === 'unused' || use === 'in-use'
}

export function artoriaOfferUse(args: {
  offer: ArtoriaWebQrOffer
  receivedAt: number
  devices: AuthorizedDevicesSnapshot
  remainingSeconds: number | null
}): ArtoriaOfferUse {
  const device = args.devices.devices.find((known) => known.deviceId === args.offer.deviceId)
  if (device?.linkUsedUp) {
    return 'used-up'
  }
  if (device && device.lastSeenAt !== null) {
    return 'in-use'
  }
  if (args.remainingSeconds === 0) {
    return 'expired'
  }
  // Only browser access read after the link was made can prove that the link is gone.
  const missing = !device && args.devices.webAccessReadAt > args.receivedAt
  return missing ? 'ended' : 'unused'
}

export function formatExpiryCountdown(remainingSeconds: number | null): string | null {
  if (remainingSeconds === null || remainingSeconds < 0) {
    return null
  }
  const mins = Math.floor(remainingSeconds / 60)
  const secs = remainingSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}
