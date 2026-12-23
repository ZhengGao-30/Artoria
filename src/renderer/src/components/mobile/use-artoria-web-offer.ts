import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useNow } from '@/lib/window-activity/use-now'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import type { AuthorizedDevicesSnapshot } from './artoria-authorized-devices'
import { refreshArtoriaAuthorizedDevices } from './artoria-authorized-devices'
import {
  artoriaOfferUse,
  isUsableOffer,
  type ArtoriaOfferUse,
  type ArtoriaWebQrOffer
} from './artoria-web-offer'

export type ArtoriaOfferTarget = {
  /** Tells apart the same address on two tabs. */
  key: string
  /** Links are made and renewed without a click. Never for a target that opens the port. */
  automatic: boolean
  request: { usePublicTunnel: true } | { address: string; reach: 'network' }
}

export type ArtoriaOfferFailure = {
  reason: string | null
  /** The failed request would have replaced a link that still worked. */
  replacing: boolean
}

type OfferState = {
  targetKey: string | null
  offer: ArtoriaWebQrOffer | null
  receivedAt: number
  loading: boolean
  failure: ArtoriaOfferFailure | null
}

export type ArtoriaOfferRequestResult = 'shown' | 'failed' | 'ignored'

const NO_OFFER: OfferState = {
  targetKey: null,
  offer: null,
  receivedAt: 0,
  loading: false,
  failure: null
}
// A first connection changes no listed name, so nothing announces it.
const USE_CHECK_INTERVAL_MS = 4_000

/** The link for one target. Leaving the target drops the link, and any answer still on its way. */
export function useArtoriaWebOffer(
  target: ArtoriaOfferTarget | null,
  devices: AuthorizedDevicesSnapshot
): {
  offer: ArtoriaWebQrOffer | null
  use: ArtoriaOfferUse | null
  remainingSeconds: number | null
  loading: boolean
  failure: ArtoriaOfferFailure | null
  request: (options?: { rotate?: boolean }) => Promise<ArtoriaOfferRequestResult>
} {
  const [stored, setStored] = useState(NO_OFFER)
  const requestSeqRef = useRef(0)
  const targetKey = target?.key ?? null
  const state = stored.targetKey === targetKey ? stored : NO_OFFER
  const { offer, receivedAt, loading, failure } = state

  const now = useNow(1_000, offer !== null)
  const expiresAt = offer?.expiresAt ?? null
  const remainingSeconds =
    expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - now) / 1000))
  const use = offer ? artoriaOfferUse({ offer, receivedAt, devices, remainingSeconds }) : null

  const request = async (
    options: { rotate?: boolean } = {}
  ): Promise<ArtoriaOfferRequestResult> => {
    if (!target) {
      return 'ignored'
    }
    const seq = ++requestSeqRef.current
    setStored({ ...state, targetKey: target.key, loading: true, failure: null })
    const result = await window.api.mobile
      .getWebPairingQR({ ...target.request, ...(options.rotate ? { rotate: true } : {}) })
      .catch((error: unknown) => {
        console.error('The remote link request failed:', error)
        return { available: false as const, reason: undefined }
      })
    if (seq !== requestSeqRef.current) {
      return 'ignored'
    }
    if (!result.available) {
      setStored({
        ...NO_OFFER,
        targetKey: target.key,
        failure: {
          reason: result.reason ?? null,
          replacing: isUsableOffer(use)
        }
      })
      return 'failed'
    }
    setStored({ ...NO_OFFER, targetKey: target.key, offer: result, receivedAt: Date.now() })
    return 'shown'
  }

  useEffect(
    () => () => {
      requestSeqRef.current += 1
      setStored(NO_OFFER)
    },
    [targetKey]
  )

  const automaticKey = target?.automatic ? target.key : null
  const requestAutomatically = useEffectEvent(() => {
    void request()
  })
  useEffect(() => {
    if (automaticKey !== null) {
      requestAutomatically()
    }
  }, [automaticKey])

  // A device may have connected in the last seconds, so ask once more before replacing the link.
  const expired = use === 'expired' && !loading
  const handleExpiry = useEffectEvent(async () => {
    const seq = requestSeqRef.current
    const latest = await refreshArtoriaAuthorizedDevices()
    const device = latest.find((known) => known.deviceId === offer?.deviceId)
    const connected = (device?.lastSeenAt ?? null) !== null
    if (automaticKey !== null && !connected && seq === requestSeqRef.current) {
      // Without `rotate`: that would also cancel unused links made in Settings or with `orca pair`.
      await request()
    }
  })
  useEffect(() => {
    if (expired) {
      void handleExpiry()
    }
  }, [expired])

  // Also while in use: a browser that saves its own key uses the link up moments later.
  const usable = isUsableOffer(use)
  useEffect(() => {
    if (!usable) {
      return
    }
    return installWindowVisibilityInterval({
      run: () => void refreshArtoriaAuthorizedDevices(),
      intervalMs: USE_CHECK_INTERVAL_MS
    })
  }, [usable])

  return { offer, use, remainingSeconds, loading, failure, request }
}
