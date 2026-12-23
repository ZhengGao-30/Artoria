import { useState } from 'react'
import { toast } from 'sonner'
import { useMountedRef } from '@/hooks/useMountedRef'
import { useTranslate } from '@/i18n/use-translate'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { artoriaTunnelErrorText } from './artoria-tunnel-copy'
import { useArtoriaPublicTunnelStatus } from './use-artoria-remote-status'

export function useArtoriaTunnelActions(): {
  tunnelStatus: ArtoriaPublicTunnelStatus
  tunnelActionBusy: boolean
  handleStartTunnel: () => Promise<void>
  handleStopTunnel: () => Promise<void>
} {
  const t = useTranslate()
  const mountedRef = useMountedRef()
  const { status, start, stop } = useArtoriaPublicTunnelStatus()
  const [busy, setBusy] = useState(false)

  const run = async (
    action: () => Promise<ArtoriaPublicTunnelStatus>,
    failedText: string
  ): Promise<void> => {
    setBusy(true)
    const next = await action().catch((error: unknown) => {
      console.error('The public tunnel request failed:', error)
      return null
    })
    if (!mountedRef.current) {
      return
    }
    setBusy(false)
    const problem = next ? artoriaTunnelErrorText(next, t) : failedText
    if (problem) {
      toast.error(problem)
    }
  }

  return {
    tunnelStatus: status,
    tunnelActionBusy: busy,
    handleStartTunnel: () =>
      run(start, t('artoria.remote.tunnelStartFailed', 'The public tunnel could not be started.')),
    handleStopTunnel: () =>
      run(
        stop,
        t(
          'artoria.remote.tunnelStopFailed',
          'Artoria could not confirm that the tunnel stopped. It may still be running.'
        )
      )
  }
}
