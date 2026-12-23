import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMountedRef } from '@/hooks/useMountedRef'
import type { PairingNetworkInterface } from '../../../../shared/remote-runtime/pairing/pairing-address-auto-selection'
import {
  isTailscaleOrTunnelInterface,
  lanInterfacesOf,
  readSavedCustomAddress,
  saveCustomAddress
} from './artoria-remote-addresses'

export type ArtoriaRemoteAddresses = {
  lanInterfaces: readonly PairingNetworkInterface[]
  tailscaleInterfaces: readonly PairingNetworkInterface[]
  refreshingInterfaces: boolean
  refreshInterfaces: () => Promise<void>
  selectedLanIp: string
  setSelectedLanIp: (ip: string) => void
  selectedTailscaleTarget: string
  selectTailscaleInterface: (address: string) => void
  customAddressDraft: string
  setCustomAddressDraft: (value: string) => void
  applyCustomAddress: () => void
}

/** Which address a network link would use. Choosing one opens nothing and creates no link. */
export function useArtoriaRemoteAddresses(): ArtoriaRemoteAddresses {
  const mountedRef = useMountedRef()
  const [networkInterfaces, setNetworkInterfaces] = useState<PairingNetworkInterface[]>([])
  const [refreshingInterfaces, setRefreshingInterfaces] = useState(false)
  const [selectedLanIp, setSelectedLanIp] = useState('')
  const [customAddressDraft, setCustomAddressDraft] = useState(readSavedCustomAddress)
  const [selectedTailscaleTarget, setSelectedTailscaleTarget] = useState(readSavedCustomAddress)

  const lanInterfaces = useMemo(() => lanInterfacesOf(networkInterfaces), [networkInterfaces])
  const tailscaleInterfaces = useMemo(
    () => networkInterfaces.filter(isTailscaleOrTunnelInterface),
    [networkInterfaces]
  )

  const refreshInterfaces = useCallback(async () => {
    setRefreshingInterfaces(true)
    try {
      const { interfaces } = await window.api.mobile.listNetworkInterfaces()
      if (!mountedRef.current) {
        return
      }
      setNetworkInterfaces(interfaces)
      const lanPool = lanInterfacesOf(interfaces)
      setSelectedLanIp((current) => {
        if (current && lanPool.some((item) => item.address === current)) {
          return current
        }
        const preferred = lanPool.find((item) => item.hasDefaultRoute) ?? lanPool[0]
        return preferred?.address ?? ''
      })
      const firstTailscale = interfaces.find(isTailscaleOrTunnelInterface)
      setSelectedTailscaleTarget((current) =>
        current.trim() ? current : (firstTailscale?.address ?? '')
      )
    } catch {
      // Interface enumeration is best-effort.
    } finally {
      if (mountedRef.current) {
        setRefreshingInterfaces(false)
      }
    }
  }, [mountedRef])

  useEffect(() => {
    void refreshInterfaces()
  }, [refreshInterfaces])

  const chooseTailscaleTarget = (address: string): void => {
    setSelectedTailscaleTarget(address)
    saveCustomAddress(address)
  }

  return {
    lanInterfaces,
    tailscaleInterfaces,
    refreshingInterfaces,
    refreshInterfaces,
    selectedLanIp,
    setSelectedLanIp,
    selectedTailscaleTarget,
    selectTailscaleInterface: (address) => {
      setCustomAddressDraft(address)
      chooseTailscaleTarget(address)
    },
    customAddressDraft,
    setCustomAddressDraft,
    applyCustomAddress: () => chooseTailscaleTarget(customAddressDraft.trim())
  }
}
