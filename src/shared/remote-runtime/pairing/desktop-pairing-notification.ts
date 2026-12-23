import type { DeviceScope } from '../session-graph/runtime-session-contracts'

export type DesktopPairingConnectionSource =
  | 'loopback'
  | 'private'
  | 'tailnet'
  | 'public'
  | 'relay'
  | 'public-tunnel'
  /** From loopback while the public tunnel runs, with nothing that tells the two apart. */
  | 'loopback-or-tunnel'

export type DesktopPairingNotification =
  | {
      kind: 'cli-offer-created'
      deviceId: string
      scope: DeviceScope
      createdAt: number
    }
  | {
      kind: 'device-paired'
      deviceId: string
      deviceName: string
      scope: DeviceScope
      source: DesktopPairingConnectionSource
      pairedAt: number
    }
