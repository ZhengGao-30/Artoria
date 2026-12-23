import type { Translate } from '@/i18n/use-translate'
import type { ArtoriaPublicTunnelStatus } from '../../../../shared/remote-runtime/tunnel/artoria-tunnel-types'

/** The process may still be there after a stop, so the page must not call the tunnel closed. */
export function isTunnelStopFailed(status: ArtoriaPublicTunnelStatus): boolean {
  return status.errorCode === 'stop_failed'
}

export function artoriaTunnelErrorText(
  status: ArtoriaPublicTunnelStatus,
  t: Translate
): string | null {
  switch (status.errorCode) {
    case 'local_port_unavailable':
      return t(
        'artoria.remote.tunnelError.localPort',
        'Artoria is not listening on a local port, so there is nothing to share. Restart Artoria, then try again.'
      )
    case 'unsupported_platform':
      return t(
        'artoria.remote.tunnelError.unsupportedPlatform',
        'Artoria can’t download cloudflared for this system. Install cloudflared yourself, then try again.'
      )
    case 'download_failed':
      return t(
        'artoria.remote.tunnelError.downloadFailed',
        'cloudflared could not be downloaded. Check your network or proxy, then try again.'
      )
    case 'download_mismatch':
      return t(
        'artoria.remote.tunnelError.downloadMismatch',
        'The downloaded cloudflared did not match the expected file, so Artoria did not install or run it.'
      )
    case 'install_failed':
      return t(
        'artoria.remote.tunnelError.installFailed',
        'cloudflared could not be saved on this computer. Check the free disk space, then try again.'
      )
    case 'extract_failed':
      return t(
        'artoria.remote.tunnelError.extractFailed',
        'The cloudflared archive could not be unpacked. Run “brew install cloudflared”, then try again.'
      )
    case 'launch_failed':
      return t('artoria.remote.tunnelError.launchFailed', 'cloudflared could not be started.')
    case 'startup_timeout':
      return t(
        'artoria.remote.tunnelError.startupTimeout',
        'Cloudflare did not give the tunnel an address in time. Try again.'
      )
    case 'rate_limited':
      return t(
        'artoria.remote.tunnelError.rateLimited',
        'Cloudflare is limiting new tunnels right now. Wait a few minutes, then try again.'
      )
    case 'edge_unreachable':
      return t(
        'artoria.remote.tunnelError.edgeUnreachable',
        'cloudflared could not reach Cloudflare. Check your network or proxy, then try again.'
      )
    case 'exited':
      return t(
        'artoria.remote.tunnelError.exited',
        'cloudflared closed unexpectedly, so the tunnel is no longer running.'
      )
    case 'stop_failed':
      return t(
        'artoria.remote.tunnelError.stopFailed',
        'The tunnel could not be stopped. It may still be running, and links already handed out may still work. Try again, or end cloudflared in your system’s process manager.'
      )
    case null:
    case undefined:
      return status.errorMessage
  }
}
