export type ArtoriaPublicTunnelState =
  | 'idle'
  | 'downloading'
  | 'starting'
  | 'running'
  | 'stopping'
  | 'error'

export type ArtoriaPublicTunnelErrorCode =
  | 'local_port_unavailable'
  | 'unsupported_platform'
  | 'download_failed'
  | 'download_mismatch'
  | 'install_failed'
  | 'extract_failed'
  | 'launch_failed'
  | 'startup_timeout'
  | 'rate_limited'
  | 'edge_unreachable'
  | 'exited'
  /** The process is still there after a stop, so `state` stays `running`. */
  | 'stop_failed'

export type ArtoriaPublicTunnelStatus = {
  state: ArtoriaPublicTunnelState
  publicUrl: string | null
  localTargetUrl: string | null
  binarySource: 'system' | 'managed' | null
  downloadProgressPercent: number | null
  errorMessage: string | null
  /** Why `errorMessage` is set, for windows to translate. */
  errorCode?: ArtoriaPublicTunnelErrorCode | null
  startedAt: number | null
}
