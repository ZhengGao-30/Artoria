import type React from 'react'
import { act, render, screen, type RenderResult } from '@testing-library/react'
import { vi } from 'vitest'
import type { PreloadApi } from '../../../../preload/api-types'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'

type MobileApi = PreloadApi['mobile']
type WebOfferArgs = Parameters<MobileApi['getWebPairingQR']>[0]
type WebOfferAnswer = Awaited<ReturnType<MobileApi['getWebPairingQR']>>
type Grant = Awaited<ReturnType<MobileApi['listRuntimeAccessGrants']>>['grants'][number]

export const LAN_ADDRESS = '192.168.31.24'
export const SECOND_LAN_ADDRESS = '10.0.0.7'
export const TAILSCALE_ADDRESS = '100.90.10.2'
export const TUNNEL_URL = 'https://artoria-star.trycloudflare.com'

export const IDLE_TUNNEL: ArtoriaPublicTunnelStatus = {
  state: 'idle',
  publicUrl: null,
  localTargetUrl: null,
  binarySource: null,
  downloadProgressPercent: null,
  errorMessage: null,
  startedAt: null
}

export const RUNNING_TUNNEL: ArtoriaPublicTunnelStatus = {
  ...IDLE_TUNNEL,
  state: 'running',
  publicUrl: TUNNEL_URL,
  localTargetUrl: 'http://127.0.0.1:7420',
  binarySource: 'managed',
  startedAt: 1000
}

export const STUCK_TUNNEL: ArtoriaPublicTunnelStatus = {
  ...RUNNING_TUNNEL,
  errorCode: 'stop_failed',
  errorMessage: 'The tunnel process did not exit.'
}

export function webOffer(
  deviceId: string,
  overrides: { expiresAt?: number | null; host?: string } = {}
): Extract<WebOfferAnswer, { available: true }> {
  const host = overrides.host ?? 'link.example'
  return {
    available: true,
    qrDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    qrSize: 180,
    webClientUrl: `http://${host}/web-index.html#pairing=${deviceId}`,
    pairingUrl: `artoria://pair?code=${deviceId}`,
    artoriaPairingUrl: `artoria://pair?code=${deviceId}`,
    endpoint: `ws://${host}`,
    deviceId,
    expiresAt: overrides.expiresAt === undefined ? Date.now() + 240_000 : overrides.expiresAt
  }
}

export function grant(deviceId: string, lastSeenAt: number | null, name = deviceId): Grant {
  return { deviceId, name, createdAt: 1000, lastSeenAt }
}

/** A stand-in for the main process: every request that could open the port is counted. */
export function installRemotePageApi(options: { tunnel?: ArtoriaPublicTunnelStatus } = {}) {
  let tunnel = options.tunnel ?? IDLE_TUNNEL
  let publishTunnel: (status: ArtoriaPublicTunnelStatus) => void = () => {}
  const grants: Grant[] = []
  let offers = 0
  const mobile = {
    getWebPairingQR: vi.fn(async (_args?: WebOfferArgs): Promise<WebOfferAnswer> => {
      const offer = webOffer(`link-${++offers}`)
      grants.push(grant(offer.deviceId, null))
      return offer
    }),
    getPublicTunnelStatus: vi.fn(async () => tunnel),
    startPublicTunnel: vi.fn(async () => tunnel),
    stopPublicTunnel: vi.fn(async () => tunnel),
    onPublicTunnelStatusChanged: vi.fn((callback: typeof publishTunnel) => {
      publishTunnel = callback
      return () => {}
    }),
    listNetworkInterfaces: vi.fn(async () => ({
      interfaces: [
        { name: 'Wi-Fi', address: LAN_ADDRESS, hasDefaultRoute: true },
        { name: 'Ethernet', address: SECOND_LAN_ADDRESS },
        { name: 'Tailscale', address: TAILSCALE_ADDRESS, tunnel: true }
      ]
    })),
    listDevices: vi.fn<MobileApi['listDevices']>(async () => ({ devices: [] })),
    listRuntimeAccessGrants: vi.fn(async () => ({ grants: [...grants] })),
    revokeDevice: vi.fn(async () => ({ revoked: true })),
    revokeRuntimeAccess: vi.fn<MobileApi['revokeRuntimeAccess']>(async () => ({ revoked: true })),
    onDevicesChanged: vi.fn(() => () => {}),
    getWindowsFirewallStatus: vi.fn(async () => ({ supported: false }))
  }
  vi.stubGlobal('api', { mobile, ui: { writeClipboardText: vi.fn(async () => {}) } })
  return {
    mobile,
    grants,
    setTunnel(next: ArtoriaPublicTunnelStatus): void {
      tunnel = next
      act(() => publishTunnel(next))
    }
  }
}

/** Lets every answer that is already on its way arrive. */
export async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

export async function openPage(content: React.JSX.Element): Promise<RenderResult> {
  const page = render(content)
  await settle()
  return page
}

export function addressButton(address: string): HTMLElement {
  return screen.getByRole('button', { name: (name) => name.endsWith(address) })
}

export function remoteTab(index: 0 | 1 | 2): HTMLElement {
  return screen.getAllByRole('tab')[index]!
}

export function shownLink(): string {
  return screen.getByTestId('artoria-remote-web-url').textContent ?? ''
}

export function shownLinkUse(): string {
  return screen.getByTestId('artoria-remote-link-use').textContent ?? ''
}

export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
