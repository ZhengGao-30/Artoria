import type { ChildProcess } from 'node:child_process'
import process from 'node:process'
import { spawnNativeProcess } from '@orca/process-host/native-process-spawn'
import type {
  ArtoriaPublicTunnelErrorCode,
  ArtoriaPublicTunnelStatus
} from '../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { mainSessionFetch } from '../network/main-session-fetch'
import type { ResolvedCloudflaredBinary } from './artoria-tunnel-binary'
import { writeTunnelConfig } from './artoria-tunnel-config'
import { classifyTunnelOutput, tunnelFailure, TunnelStartError } from './artoria-tunnel-failure'
import { extractQuickTunnelUrl, watchTunnelOutput } from './artoria-tunnel-output'
import {
  TunnelProcess,
  type ArtoriaTunnelSpawnFn,
  type TunnelStopTimeouts
} from './artoria-tunnel-process'
import { tunnelProcessTree, type TunnelProcessTree } from './artoria-tunnel-process-tree'
import { tunnelProcessEnv } from './artoria-tunnel-process-env'
import { CloudflaredBinarySource } from './cloudflared-binary-source'
import { findCloudflaredRelease, type CloudflaredReleaseLookup } from './cloudflared-release'

export { extractQuickTunnelUrl }
export type { ArtoriaTunnelSpawnFn }

export type ArtoriaTunnelManagerOptions = {
  userDataPath: string
  platform?: NodeJS.Platform
  arch?: string
  spawnProcess?: ArtoriaTunnelSpawnFn
  /** Off for an injected `spawnProcess` unless given: its pids may belong to other programs. */
  processTree?: Partial<TunnelProcessTree>
  fetchFn?: typeof fetch
  findRelease?: CloudflaredReleaseLookup
  downloadRetryDelaysMs?: readonly number[]
  startupTimeoutMs?: number
  probeTimeoutMs?: number
  stopTimeouts?: TunnelStopTimeouts
}

type PendingStart = {
  port: number
  cancel: AbortController
  promise: Promise<ArtoriaPublicTunnelStatus>
}

type TunnelRun = {
  localPort: number
  tunnel: TunnelProcess
  errorOutput: () => string
  /** Set when Artoria itself ends the run, so the exit is not reported as a crash. */
  endReason: ArtoriaPublicTunnelErrorCode | null
  startupTimer: ReturnType<typeof setTimeout>
  settleStartup: (status: ArtoriaPublicTunnelStatus) => void
}

const DEFAULT_STARTUP_TIMEOUT_MS = 30_000
const DEFAULT_PROBE_TIMEOUT_MS = 5_000
const DEFAULT_STOP_TIMEOUTS: TunnelStopTimeouts = { graceMs: 1_500, killMs: 3_000 }
const DEFAULT_DOWNLOAD_RETRY_DELAYS_MS = [1_000, 3_000]

const IDLE_STATUS: ArtoriaPublicTunnelStatus = {
  state: 'idle',
  publicUrl: null,
  localTargetUrl: null,
  binarySource: null,
  downloadProgressPercent: null,
  errorMessage: null,
  errorCode: null,
  startedAt: null
}

export class ArtoriaTunnelManager {
  private readonly binarySource: CloudflaredBinarySource
  private readonly spawnProcess: ArtoriaTunnelSpawnFn
  private readonly processTree: TunnelProcessTree
  private readonly listeners = new Set<(status: ArtoriaPublicTunnelStatus) => void>()
  private status = IDLE_STATUS
  private activeRun: TunnelRun | null = null
  private pendingStart: PendingStart | null = null
  private inFlightStop: Promise<ArtoriaPublicTunnelStatus> | null = null

  constructor(private readonly options: ArtoriaTunnelManagerOptions) {
    const platform = options.platform ?? process.platform
    this.spawnProcess = options.spawnProcess ?? spawnNativeProcess
    this.processTree = {
      ...(options.spawnProcess ? { killTree: null, group: null } : tunnelProcessTree(platform)),
      ...options.processTree
    }
    this.binarySource = new CloudflaredBinarySource({
      userDataPath: options.userDataPath,
      platform,
      arch: options.arch ?? process.arch,
      findRelease: options.findRelease ?? findCloudflaredRelease,
      fetchFn: options.fetchFn ?? mainSessionFetch,
      spawnProcess: this.spawnProcess,
      retryDelaysMs: options.downloadRetryDelaysMs ?? DEFAULT_DOWNLOAD_RETRY_DELAYS_MS,
      probeTimeoutMs: options.probeTimeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
    })
  }

  getStatus(): ArtoriaPublicTunnelStatus {
    return { ...this.status }
  }

  onStatusChanged(listener: (status: ArtoriaPublicTunnelStatus) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private publish(patch: Partial<ArtoriaPublicTunnelStatus>): ArtoriaPublicTunnelStatus {
    this.status = { ...this.status, ...patch }
    const snapshot = this.getStatus()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
    return snapshot
  }

  private publishIdle(): ArtoriaPublicTunnelStatus {
    return this.publish({ ...IDLE_STATUS, binarySource: this.status.binarySource })
  }

  private publishFailure(code: ArtoriaPublicTunnelErrorCode): ArtoriaPublicTunnelStatus {
    return this.publish({
      state: 'error',
      publicUrl: null,
      downloadProgressPercent: null,
      startedAt: null,
      ...tunnelFailure(code)
    })
  }

  private publishStopFailed(): ArtoriaPublicTunnelStatus {
    return this.publish({ state: 'running', ...tunnelFailure('stop_failed') })
  }

  async start(localPort: number | null): Promise<ArtoriaPublicTunnelStatus> {
    if (localPort === null || !Number.isInteger(localPort) || localPort < 1 || localPort > 65_535) {
      return this.activeRun ? this.getStatus() : this.publishFailure('local_port_unavailable')
    }
    if (!this.inFlightStop) {
      if (this.pendingStart?.port === localPort) {
        return this.pendingStart.promise
      }
      const { state, errorCode } = this.status
      if (state === 'running' && !errorCode && this.activeRun?.localPort === localPort) {
        return this.getStatus()
      }
    }
    if (this.activeRun || this.pendingStart || this.inFlightStop) {
      const stopped = await this.stop()
      // Never a second tunnel beside one that would not stop; another caller may also have started one.
      return stopped.errorCode === 'stop_failed' ? stopped : this.start(localPort)
    }

    const cancel = new AbortController()
    const promise = this.runStart(localPort, cancel.signal)
    this.pendingStart = { port: localPort, cancel, promise }
    try {
      return await promise
    } finally {
      if (this.pendingStart?.promise === promise) {
        this.pendingStart = null
      }
    }
  }

  private async runStart(
    localPort: number,
    canceled: AbortSignal
  ): Promise<ArtoriaPublicTunnelStatus> {
    const localTargetUrl = `http://127.0.0.1:${String(localPort)}`
    let resolved: ResolvedCloudflaredBinary
    let configPath: string
    try {
      resolved = await this.binarySource.resolve(canceled, (downloadProgressPercent) => {
        if (!canceled.aborted) {
          this.publish({
            ...IDLE_STATUS,
            state: 'downloading',
            localTargetUrl,
            binarySource: 'managed',
            downloadProgressPercent
          })
        }
      })
      configPath = await writeTunnelConfig(this.options.userDataPath)
    } catch (error) {
      if (canceled.aborted) {
        return this.getStatus()
      }
      console.warn('[remote-tunnel] cloudflared is not ready:', error)
      this.publish({ localTargetUrl })
      return this.publishFailure(error instanceof TunnelStartError ? error.code : 'launch_failed')
    }
    if (canceled.aborted) {
      return this.getStatus()
    }

    this.publish({
      ...IDLE_STATUS,
      state: 'starting',
      localTargetUrl,
      binarySource: resolved.binarySource
    })
    let child: ChildProcess
    try {
      child = this.spawnProcess(
        resolved.binaryPath,
        ['tunnel', '--config', configPath, '--url', localTargetUrl, '--no-autoupdate'],
        {
          env: tunnelProcessEnv(),
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
          detached: this.processTree.group !== null
        }
      )
    } catch (error) {
      console.warn('[remote-tunnel] cloudflared could not be started:', error)
      return this.publishFailure('launch_failed')
    }
    return this.followRun(child, localPort)
  }

  private followRun(child: ChildProcess, localPort: number): Promise<ArtoriaPublicTunnelStatus> {
    return new Promise((resolve) => {
      const run: TunnelRun = {
        localPort,
        tunnel: new TunnelProcess(
          child,
          this.processTree,
          this.options.stopTimeouts ?? DEFAULT_STOP_TIMEOUTS
        ),
        errorOutput: watchTunnelOutput(child, (publicUrl) => {
          if (this.activeRun === run && this.status.state === 'starting' && !run.endReason) {
            clearTimeout(run.startupTimer)
            resolve(this.publish({ state: 'running', publicUrl, startedAt: Date.now() }))
          }
        }),
        endReason: null,
        startupTimer: setTimeout(() => {
          void this.endSlowStartup(run)
        }, this.options.startupTimeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS),
        settleStartup: resolve
      }
      run.startupTimer.unref?.()
      this.activeRun = run
      run.tunnel.onEnded(() => this.handleEnded(run))
    })
  }

  private async endSlowStartup(run: TunnelRun): Promise<void> {
    run.endReason = 'startup_timeout'
    const stopped = await run.tunnel.stop()
    if (this.activeRun !== run || this.inFlightStop) {
      return
    }
    if (stopped) {
      this.handleEnded(run)
    } else {
      run.settleStartup(this.publishStopFailed())
    }
  }

  private handleEnded(run: TunnelRun): void {
    if (this.activeRun !== run || this.inFlightStop) {
      return
    }
    this.activeRun = null
    clearTimeout(run.startupTimer)
    if (this.status.errorCode === 'stop_failed') {
      this.publishIdle()
      return
    }
    const code = run.tunnel.neverStarted
      ? 'launch_failed'
      : (run.endReason ?? classifyTunnelOutput(run.errorOutput()))
    console.warn(`[remote-tunnel] cloudflared ended (${code}):`, run.errorOutput().trim())
    run.settleStartup(this.publishFailure(code))
  }

  stop(): Promise<ArtoriaPublicTunnelStatus> {
    this.inFlightStop ??= this.runStop().finally(() => {
      this.inFlightStop = null
    })
    return this.inFlightStop
  }

  private async runStop(): Promise<ArtoriaPublicTunnelStatus> {
    this.cancelPendingStart()
    const run = this.activeRun
    if (!run) {
      return this.publishIdle()
    }
    clearTimeout(run.startupTimer)
    this.publish({ state: 'stopping', errorCode: null, errorMessage: null })
    const stopped = await run.tunnel.stop()
    if (stopped) {
      this.activeRun = null
    }
    const status = stopped ? this.publishIdle() : this.publishStopFailed()
    run.settleStartup(status)
    return status
  }

  private cancelPendingStart(): void {
    this.pendingStart?.cancel.abort()
    this.pendingStart = null
  }

  dispose(): void {
    this.cancelPendingStart()
    if (this.activeRun) {
      clearTimeout(this.activeRun.startupTimer)
      this.activeRun.tunnel.abandon()
    }
    this.activeRun = null
    this.status = IDLE_STATUS
    this.listeners.clear()
  }
}
