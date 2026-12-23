import type { RuntimeAccessGrant } from '../../shared/remote-runtime/host-catalog/runtime-access-grants'
import {
  isPairedMobileDevice,
  isSupersededMobileTokenRow,
  type DeviceEntry
} from '../runtime/rpc/server/pairing/device-entry'
import type { DeviceRegistry } from '../runtime/rpc/server/pairing/device-registry'
import { usesLegacyE2EE } from '../runtime/rpc/server/pairing/device-sighting'
import { usesOlderPairingMethod } from '../runtime/rpc/server/pairing/pairing-ticket-exchange'
import type { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import type { IpcHandleRegistrar } from './lazy-ipc-handle-group'

function toRuntimeAccessGrant(
  device: DeviceEntry,
  devices: readonly DeviceEntry[]
): RuntimeAccessGrant {
  return {
    deviceId: device.deviceId,
    name: device.name,
    createdAt: device.pairedAt,
    lastSeenAt: device.lastSeenAt > 0 ? device.lastSeenAt : null,
    usesLegacyEncryption: usesLegacyE2EE(device),
    ...(usesOlderPairingMethod(device, devices) ? { olderPairingMethod: true as const } : {}),
    // Only a saved browser key or a desktop's own token raises the revision of a link.
    ...(device.bearerRetired || (device.credentialRevision ?? 0) > 0
      ? { linkUsedUp: true as const }
      : {})
  }
}

/** An empty list that could not be read is an error, not an answer of "no devices". */
function requireKnownList<T>(registry: DeviceRegistry, rows: T[]): T[] {
  if (rows.length === 0 && !registry.isReadable()) {
    throw new Error('The paired device list could not be read.')
  }
  return rows
}

export function registerMobilePairedDeviceHandlers(
  rpcServer: OrcaRuntimeRpcServer,
  ipc: IpcHandleRegistrar
): void {
  const requireRegistry = (): DeviceRegistry => {
    const registry = rpcServer.getDeviceRegistry()
    if (!registry) {
      throw new Error('The paired device list is not available.')
    }
    return registry
  }

  ipc.handle('mobile:listDevices', () => {
    const registry = requireRegistry()
    const all = registry.listDevices()
    return {
      devices: requireKnownList(
        registry,
        all
          .filter((d) => isPairedMobileDevice(d) && !isSupersededMobileTokenRow(d, all))
          .map((d) => ({
            deviceId: d.deviceId,
            name: d.name,
            pairedAt: d.pairedAt,
            lastSeenAt: d.lastSeenAt,
            usesLegacyEncryption: usesLegacyE2EE(d),
            ...(usesOlderPairingMethod(d, all) ? { olderPairingMethod: true as const } : {})
          }))
      )
    }
  })

  ipc.handle('mobile:listRuntimeAccessGrants', () => {
    const registry = requireRegistry()
    // Runtime links are bearer credentials immediately, so unconnected grants must remain revocable.
    const all = registry.listDevices({ fresh: true })
    return {
      grants: requireKnownList(
        registry,
        all
          // A relayed client's child is its desktop's to manage, and goes with that desktop's grant.
          .filter((d) => d.scope === 'runtime' && d.parentDeviceId === undefined)
          .sort((a, b) => b.pairedAt - a.pairedAt)
          .map((d) => toRuntimeAccessGrant(d, all))
      )
    }
  })

  const isAlreadyRevoked = (registry: DeviceRegistry, deviceId: string): boolean =>
    registry.isReadable() &&
    !registry.listDevices({ fresh: true }).some((device) => device.deviceId === deviceId)

  ipc.handle('mobile:revokeDevice', async (_event, args: { deviceId: string }) => {
    const registry = rpcServer.getDeviceRegistry()
    if (!registry) {
      return { revoked: false }
    }
    const revoked = await rpcServer.revokeMobileDevice(args.deviceId)
    return !revoked && isAlreadyRevoked(registry, args.deviceId)
      ? { revoked: false, alreadyRevoked: true }
      : { revoked }
  })

  ipc.handle('mobile:revokeRuntimeAccess', (_event, args: { deviceId: string }) => {
    const registry = rpcServer.getDeviceRegistry()
    if (!registry) {
      return { revoked: false }
    }
    const revoked = rpcServer.revokeRuntimeAccess(args.deviceId)
    return !revoked && isAlreadyRevoked(registry, args.deviceId)
      ? { revoked: false, alreadyRevoked: true }
      : { revoked }
  })
}
