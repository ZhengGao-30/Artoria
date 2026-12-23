import type { PairingNetworkInterface } from '../../../../shared/remote-runtime/pairing/pairing-address-auto-selection'

const CUSTOM_ADDRESS_STORAGE_KEY = 'artoria.remote.customAddress'

export function isTailscaleOrTunnelInterface(iface: PairingNetworkInterface): boolean {
  if (iface.tunnel) {
    return true
  }
  const parts = iface.address.trim().split('.')
  if (parts.length === 4 && parts[0] === '100') {
    const second = Number(parts[1])
    if (Number.isInteger(second) && second >= 64 && second <= 127) {
      return true
    }
  }
  const lowerName = iface.name.toLowerCase()
  return (
    lowerName.includes('tailscale') ||
    lowerName.includes('utun') ||
    lowerName.includes('wireguard') ||
    lowerName.includes('zerotier')
  )
}

export function lanInterfacesOf(
  interfaces: readonly PairingNetworkInterface[]
): readonly PairingNetworkInterface[] {
  const lan = interfaces.filter((iface) => !isTailscaleOrTunnelInterface(iface))
  return lan.length > 0 ? lan : interfaces
}

export function readSavedCustomAddress(): string {
  try {
    return window.localStorage.getItem(CUSTOM_ADDRESS_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveCustomAddress(value: string): void {
  try {
    if (value.trim()) {
      window.localStorage.setItem(CUSTOM_ADDRESS_STORAGE_KEY, value.trim())
    } else {
      window.localStorage.removeItem(CUSTOM_ADDRESS_STORAGE_KEY)
    }
  } catch {
    // Ignore storage restriction in private contexts.
  }
}
