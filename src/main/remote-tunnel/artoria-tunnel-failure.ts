import type { ArtoriaPublicTunnelErrorCode } from '../../shared/remote-runtime/tunnel/artoria-tunnel-types'

const FAILURE_MESSAGES: Record<ArtoriaPublicTunnelErrorCode, string> = {
  local_port_unavailable: 'Artoria is not listening on a local port, so there is nothing to share.',
  unsupported_platform:
    'Artoria cannot download cloudflared for this system. Install cloudflared yourself and retry.',
  download_failed: 'cloudflared could not be downloaded. Check your network or proxy and retry.',
  download_mismatch:
    'The cloudflared download did not match the expected file, so it was not installed or run.',
  install_failed: 'cloudflared could not be saved on this computer. Check disk space and retry.',
  extract_failed:
    'The cloudflared archive could not be unpacked. Install it with `brew install cloudflared` and retry.',
  launch_failed: 'cloudflared could not be started.',
  startup_timeout: 'Timed out waiting for Cloudflare to give the tunnel an address.',
  rate_limited: 'Cloudflare is limiting new tunnels right now. Wait a few minutes and retry.',
  edge_unreachable:
    'cloudflared could not reach Cloudflare. Check your network or proxy and retry.',
  exited: 'cloudflared closed unexpectedly.',
  stop_failed: 'cloudflared could not be stopped, so the tunnel may still be running.'
}

export type TunnelFailure = {
  errorCode: ArtoriaPublicTunnelErrorCode
  errorMessage: string
}

/** The only tunnel error text that reaches windows: never cloudflared output, paths or tokens. */
export function tunnelFailure(errorCode: ArtoriaPublicTunnelErrorCode): TunnelFailure {
  return { errorCode, errorMessage: FAILURE_MESSAGES[errorCode] }
}

export class TunnelStartError extends Error {
  constructor(
    readonly code: ArtoriaPublicTunnelErrorCode,
    options?: ErrorOptions
  ) {
    super(FAILURE_MESSAGES[code], options)
    this.name = 'TunnelStartError'
  }
}

// 1015 is Cloudflare's rate-limit page, which cloudflared prints when a quick tunnel is refused.
const RATE_LIMITED = /\b429\b|too many requests|error code: 1015|rate.?limit/i
const EDGE_UNREACHABLE =
  /failed to reach edge|failed to dial|failed to request quick tunnel|no such host|network is unreachable|i\/o timeout|context deadline exceeded|tls handshake/i

export function classifyTunnelOutput(output: string): ArtoriaPublicTunnelErrorCode {
  if (RATE_LIMITED.test(output)) {
    return 'rate_limited'
  }
  return EDGE_UNREACHABLE.test(output) ? 'edge_unreachable' : 'exited'
}
