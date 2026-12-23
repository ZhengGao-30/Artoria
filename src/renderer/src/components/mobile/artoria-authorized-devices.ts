import type { RuntimeAccessGrant } from '../../../../shared/remote-runtime/host-catalog/runtime-access-grants'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'

export type AuthorizedRemoteDevice = {
  deviceId: string
  name: string
  kind: 'web' | 'mobile' | 'both'
  pairedAt: number
  /** Null while nothing has connected with it, so it is still only an unused link. */
  lastSeenAt: number | null
  usesLegacyEncryption: boolean
  olderPairingMethod: boolean
  /** This is a link that lets nobody else in. */
  linkUsedUp: boolean
}

export type AuthorizedDevicesSnapshot = {
  /** The last phones and the last browser access that could be read. */
  devices: readonly AuthorizedRemoteDevice[]
  /** False until both have been read once; an empty `devices` means nothing before that. */
  loaded: boolean
  loading: boolean
  /** What the latest read could not get, so `devices` may be out of date. */
  unread: 'part' | 'all' | null
  /** When the browser access in `devices` was asked for; 0 while it has never been read. */
  webAccessReadAt: number
}

type MobileDeviceRow = {
  deviceId: string
  name: string
  pairedAt: number
  lastSeenAt: number
  usesLegacyEncryption?: boolean
  olderPairingMethod?: true
}

const DEVICES_CHANGED_DEBOUNCE_MS = 140

let snapshot: AuthorizedDevicesSnapshot = {
  devices: [],
  loaded: false,
  loading: false,
  unread: null,
  webAccessReadAt: 0
}
// Phones and browser access are read separately, so each keeps its own last answer.
let knownGrants: readonly RuntimeAccessGrant[] | null = null
let knownPhones: readonly MobileDeviceRow[] | null = null
let consumers = 0
let requestSeq = 0
let unsubscribeEvents: (() => void) | null = null
let refreshTimer: number | null = null
const listeners = new Set<() => void>()

function publish(patch: Partial<AuthorizedDevicesSnapshot>): void {
  snapshot = { ...snapshot, ...patch }
  for (const listener of listeners) {
    listener()
  }
}

export function subscribeAuthorizedDevices(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getAuthorizedDevicesSnapshot(): AuthorizedDevicesSnapshot {
  return snapshot
}

export function mergeAuthorizedRemoteDevices(args: {
  grants: readonly RuntimeAccessGrant[]
  mobileDevices: readonly MobileDeviceRow[]
}): AuthorizedRemoteDevice[] {
  const byId = new Map<string, AuthorizedRemoteDevice>()

  for (const grant of args.grants) {
    byId.set(grant.deviceId, {
      deviceId: grant.deviceId,
      name: grant.name || 'Artoria Web Client',
      kind: 'web',
      pairedAt: grant.createdAt,
      lastSeenAt: grant.lastSeenAt,
      usesLegacyEncryption: Boolean(grant.usesLegacyEncryption),
      olderPairingMethod: Boolean(grant.olderPairingMethod),
      linkUsedUp: Boolean(grant.linkUsedUp)
    })
  }

  for (const mobile of args.mobileDevices) {
    const existing = byId.get(mobile.deviceId)
    if (existing) {
      byId.set(mobile.deviceId, {
        ...existing,
        kind: 'both',
        name: existing.name || mobile.name,
        pairedAt: Math.min(existing.pairedAt, mobile.pairedAt),
        lastSeenAt:
          existing.lastSeenAt === null
            ? mobile.lastSeenAt
            : Math.max(existing.lastSeenAt, mobile.lastSeenAt),
        usesLegacyEncryption: existing.usesLegacyEncryption || Boolean(mobile.usesLegacyEncryption),
        olderPairingMethod: existing.olderPairingMethod || Boolean(mobile.olderPairingMethod)
      })
    } else {
      byId.set(mobile.deviceId, {
        deviceId: mobile.deviceId,
        name: mobile.name || 'Artoria Mobile Client',
        kind: 'mobile',
        pairedAt: mobile.pairedAt,
        lastSeenAt: mobile.lastSeenAt,
        usesLegacyEncryption: Boolean(mobile.usesLegacyEncryption),
        olderPairingMethod: Boolean(mobile.olderPairingMethod),
        linkUsedUp: false
      })
    }
  }

  return [...byId.values()].sort((left, right) => {
    const leftTouch = left.lastSeenAt ?? left.pairedAt
    const rightTouch = right.lastSeenAt ?? right.pairedAt
    return rightTouch - leftTouch
  })
}

function mergeKnownDevices(): AuthorizedRemoteDevice[] {
  return mergeAuthorizedRemoteDevices({
    grants: knownGrants ?? [],
    mobileDevices: knownPhones ?? []
  })
}

/** Reads phones and browser access again. The one that fails keeps what was last known of it. */
async function readAuthorizedDevices(): Promise<{ web: boolean; phones: boolean }> {
  const requestId = ++requestSeq
  const readAt = Date.now()
  publish({ loading: true })
  const [grants, phones] = await Promise.allSettled([
    window.api.mobile.listRuntimeAccessGrants(),
    window.api.mobile.listDevices()
  ])
  // A newer read answers for this one.
  if (requestId !== requestSeq) {
    return { web: false, phones: false }
  }
  const read = { web: grants.status === 'fulfilled', phones: phones.status === 'fulfilled' }
  if (grants.status === 'fulfilled') {
    knownGrants = grants.value.grants
  } else {
    console.error('The browsers with access could not be read:', grants.reason)
  }
  if (phones.status === 'fulfilled') {
    knownPhones = phones.value.devices
  } else {
    console.error('The paired phones could not be read:', phones.reason)
  }
  publish({
    devices: mergeKnownDevices(),
    loaded: knownGrants !== null && knownPhones !== null,
    loading: false,
    unread: read.web && read.phones ? null : read.web || read.phones ? 'part' : 'all',
    ...(read.web ? { webAccessReadAt: readAt } : {})
  })
  return read
}

export async function refreshArtoriaAuthorizedDevices(): Promise<
  readonly AuthorizedRemoteDevice[]
> {
  if (isPairedWebClientWindow() || !window.api?.mobile?.listDevices) {
    return snapshot.devices
  }
  await readAuthorizedDevices()
  return snapshot.devices
}

/** True only when this device can no longer connect. */
export async function revokeArtoriaAuthorizedDevice(
  device: Pick<AuthorizedRemoteDevice, 'deviceId' | 'kind'>
): Promise<boolean> {
  const { deviceId, kind } = device
  const results = await Promise.all([
    kind === 'mobile'
      ? null
      : window.api.mobile.revokeRuntimeAccess({ deviceId }).catch(() => null),
    kind === 'web' ? null : window.api.mobile.revokeDevice({ deviceId }).catch(() => null)
  ])
  const revoked = results.some((result) => result?.revoked || result?.alreadyRevoked)
  if (revoked) {
    // Shown at once: a failed read below would otherwise bring the revoked device back.
    knownGrants = knownGrants?.filter((known) => known.deviceId !== deviceId) ?? null
    knownPhones = knownPhones?.filter((known) => known.deviceId !== deviceId) ?? null
    publish({ devices: mergeKnownDevices() })
  }
  const read = await readAuthorizedDevices()
  // Only a new answer from every list that held the device can confirm or refute it.
  return (kind === 'mobile' || read.web) && (kind === 'web' || read.phones)
    ? !snapshot.devices.some((known) => known.deviceId === deviceId)
    : revoked
}

function scheduleRefresh(): void {
  if (refreshTimer !== null) {
    window.clearTimeout(refreshTimer)
  }
  refreshTimer = window.setTimeout(() => {
    refreshTimer = null
    void refreshArtoriaAuthorizedDevices()
  }, DEVICES_CHANGED_DEBOUNCE_MS)
}

/** Keeps the list current while something shows it. */
export function retainAuthorizedDevices(): () => void {
  // Changes while nothing listens are missed, so the first consumer always reads again.
  const readNow = consumers === 0 || (!snapshot.loaded && !snapshot.loading)
  if (consumers === 0) {
    const handleFocus = (): void => {
      void refreshArtoriaAuthorizedDevices()
    }
    const unsubscribeIpc = window.api.mobile.onDevicesChanged(scheduleRefresh)
    window.addEventListener('focus', handleFocus)
    unsubscribeEvents = () => {
      unsubscribeIpc()
      window.removeEventListener('focus', handleFocus)
    }
  }
  consumers += 1
  if (readNow) {
    void refreshArtoriaAuthorizedDevices()
  }
  return () => {
    consumers -= 1
    if (consumers === 0) {
      unsubscribeEvents?.()
      unsubscribeEvents = null
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer)
        refreshTimer = null
      }
    }
  }
}
