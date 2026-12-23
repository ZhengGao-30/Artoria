import { useEffect, useSyncExternalStore } from 'react'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import {
  getAuthorizedDevicesSnapshot,
  mergeAuthorizedRemoteDevices,
  refreshArtoriaAuthorizedDevices,
  retainAuthorizedDevices,
  revokeArtoriaAuthorizedDevice,
  subscribeAuthorizedDevices,
  type AuthorizedDevicesSnapshot,
  type AuthorizedRemoteDevice
} from './artoria-authorized-devices'

export { mergeAuthorizedRemoteDevices }
export type { AuthorizedRemoteDevice }

const IDLE_TUNNEL_STATUS: ArtoriaPublicTunnelStatus = {
  state: 'idle',
  publicUrl: null,
  localTargetUrl: null,
  binarySource: null,
  downloadProgressPercent: null,
  errorMessage: null,
  startedAt: null
}

let tunnelSnapshot: ArtoriaPublicTunnelStatus = IDLE_TUNNEL_STATUS
let tunnelHydrated = false
let tunnelConsumers = 0
let unsubscribeTunnelEvents: (() => void) | null = null
const tunnelListeners = new Set<() => void>()

function publishTunnelStatus(next: ArtoriaPublicTunnelStatus): void {
  tunnelSnapshot = next
  tunnelHydrated = true
  for (const listener of tunnelListeners) {
    listener()
  }
}

function subscribeTunnel(listener: () => void): () => void {
  tunnelListeners.add(listener)
  return () => {
    tunnelListeners.delete(listener)
  }
}

function getTunnelSnapshot(): ArtoriaPublicTunnelStatus {
  return tunnelSnapshot
}

export async function refreshArtoriaPublicTunnelStatus(): Promise<ArtoriaPublicTunnelStatus> {
  if (isPairedWebClientWindow() || !window.api?.mobile?.getPublicTunnelStatus) {
    return tunnelSnapshot
  }
  const next = await window.api.mobile.getPublicTunnelStatus()
  publishTunnelStatus(next)
  return next
}

export async function startArtoriaPublicTunnel(): Promise<ArtoriaPublicTunnelStatus> {
  const next = await window.api.mobile.startPublicTunnel()
  publishTunnelStatus(next)
  return next
}

export async function stopArtoriaPublicTunnel(): Promise<ArtoriaPublicTunnelStatus> {
  const next = await window.api.mobile.stopPublicTunnel()
  publishTunnelStatus(next)
  return next
}

export function useArtoriaPublicTunnelStatus({
  enabled = true
}: {
  enabled?: boolean
} = {}): {
  status: ArtoriaPublicTunnelStatus
  refresh: () => Promise<ArtoriaPublicTunnelStatus>
  start: () => Promise<ArtoriaPublicTunnelStatus>
  stop: () => Promise<ArtoriaPublicTunnelStatus>
} {
  const status = useSyncExternalStore(subscribeTunnel, getTunnelSnapshot, getTunnelSnapshot)

  useEffect(() => {
    if (!enabled || isPairedWebClientWindow() || !window.api?.mobile?.onPublicTunnelStatusChanged) {
      return
    }
    if (tunnelConsumers === 0) {
      unsubscribeTunnelEvents = window.api.mobile.onPublicTunnelStatusChanged((next) => {
        publishTunnelStatus(next)
      })
    }
    tunnelConsumers += 1
    if (!tunnelHydrated) {
      void refreshArtoriaPublicTunnelStatus().catch(() => {})
    }
    return () => {
      tunnelConsumers -= 1
      if (tunnelConsumers === 0) {
        unsubscribeTunnelEvents?.()
        unsubscribeTunnelEvents = null
        // Changes while nobody listens are missed, so the next reader asks again.
        tunnelHydrated = false
      }
    }
  }, [enabled])

  return {
    status,
    refresh: refreshArtoriaPublicTunnelStatus,
    start: startArtoriaPublicTunnel,
    stop: stopArtoriaPublicTunnel
  }
}

export function useArtoriaAuthorizedDevices({
  enabled = true
}: {
  enabled?: boolean
} = {}): AuthorizedDevicesSnapshot & {
  refresh: () => Promise<readonly AuthorizedRemoteDevice[]>
  revoke: (device: Pick<AuthorizedRemoteDevice, 'deviceId' | 'kind'>) => Promise<boolean>
} {
  const snapshot = useSyncExternalStore(
    subscribeAuthorizedDevices,
    getAuthorizedDevicesSnapshot,
    getAuthorizedDevicesSnapshot
  )

  useEffect(() => {
    if (!enabled || isPairedWebClientWindow() || !window.api?.mobile?.onDevicesChanged) {
      return
    }
    return retainAuthorizedDevices()
  }, [enabled])

  return {
    ...snapshot,
    refresh: refreshArtoriaAuthorizedDevices,
    revoke: revokeArtoriaAuthorizedDevice
  }
}
