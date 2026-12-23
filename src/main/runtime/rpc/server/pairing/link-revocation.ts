import type { DeviceEntry } from './device-entry'
import { hasExchangeTokenCredential } from './device-token-hash'
import { promoteExchangedTicket, retirePairingTicket } from './pairing-ticket-exchange'

export type LinkRevocation = {
  /** No other device came in through these, so they are removed with their browser. */
  removed: DeviceEntry[]
  /** Other devices still depend on these rows: the row stays, and the link admits nobody. */
  spent: DeviceEntry[]
}

/**
 * The links that the revoked browsers came in through. A session-only browser signs in again with
 * its link on every page load, so revoking only its key would let it straight back in.
 */
export function planLinkRevocation(
  devices: readonly DeviceEntry[],
  revokedIds: ReadonlySet<string>
): LinkRevocation {
  const plan: LinkRevocation = { removed: [], spent: [] }
  const usedLinkIds = new Set(
    devices
      .filter((device) => device.scope === 'runtime' && revokedIds.has(device.deviceId))
      .map((device) => device.forkedFrom)
  )
  for (const link of devices) {
    if (!usedLinkIds.has(link.deviceId) || revokedIds.has(link.deviceId)) {
      continue
    }
    if (hasExchangeTokenCredential(link)) {
      // A desktop may already have saved the token it proposed, so that one takes over now.
      plan.spent.push(promoteExchangedTicket(link))
      continue
    }
    const linkIsSpent = link.bearerRetired === true
    // A desktop swapped the link for its own token: this row is that desktop.
    if (!linkIsSpent && (link.credentialRevision ?? 0) > 0) {
      continue
    }
    const isNeeded = devices.some(
      (device) =>
        !revokedIds.has(device.deviceId) &&
        [device.forkedFrom, device.parentDeviceId, device.createdByDeviceId].includes(link.deviceId)
    )
    if (!isNeeded) {
      plan.removed.push(link)
    } else if (!linkIsSpent) {
      plan.spent.push(retirePairingTicket(link))
    }
  }
  return plan
}
