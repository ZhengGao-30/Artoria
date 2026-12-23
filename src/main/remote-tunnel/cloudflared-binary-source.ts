import {
  findVerifiedManagedCloudflared,
  installManagedCloudflared,
  probeSystemCloudflared,
  TunnelDownloadAbortedError,
  type CloudflaredInstallOptions,
  type ResolvedCloudflaredBinary
} from './artoria-tunnel-binary'
import { TunnelStartError } from './artoria-tunnel-failure'

type CloudflaredBinarySourceOptions = Omit<CloudflaredInstallOptions, 'signal' | 'onProgress'> & {
  probeTimeoutMs: number
}

/** Finds the cloudflared to run: the person's own, else the pinned copy, downloaded when needed. */
export class CloudflaredBinarySource {
  private lastInstall: Promise<void> = Promise.resolve()

  constructor(private readonly options: CloudflaredBinarySourceOptions) {}

  async resolve(
    signal: AbortSignal,
    onDownloadProgress: (percent: number) => void
  ): Promise<ResolvedCloudflaredBinary> {
    const systemBinary = await probeSystemCloudflared({
      platform: this.options.platform,
      spawnProcess: this.options.spawnProcess,
      timeoutMs: this.options.probeTimeoutMs
    })
    if (systemBinary) {
      return { binaryPath: systemBinary, binarySource: 'system' }
    }
    const cachedPath = await findVerifiedManagedCloudflared(this.options)
    if (cachedPath) {
      return { binaryPath: cachedPath, binarySource: 'managed' }
    }
    if (signal.aborted) {
      throw new TunnelDownloadAbortedError()
    }
    onDownloadProgress(0)
    // An aborted install may still be clearing the folder this one uses.
    const install = this.lastInstall.then(() =>
      installManagedCloudflared({ ...this.options, signal, onProgress: onDownloadProgress })
    )
    this.lastInstall = install.catch(() => {})
    await install
    const installedPath = await findVerifiedManagedCloudflared(this.options)
    if (!installedPath) {
      throw new TunnelStartError('download_mismatch')
    }
    return { binaryPath: installedPath, binarySource: 'managed' }
  }
}
