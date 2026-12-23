import type { ChildProcess } from 'node:child_process'
import { chmod, mkdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileSha256 } from '../node-runtime/pinned-runtime-materializer'
import {
  downloadVerifiedArchive,
  ReleaseMismatchError
} from '../node-runtime/runtime-archive-download'
import { TunnelStartError } from './artoria-tunnel-failure'
import { tunnelProcessEnv } from './artoria-tunnel-process-env'
import type { ArtoriaTunnelSpawnFn } from './artoria-tunnel-process'
import type { CloudflaredReleaseAsset, CloudflaredReleaseLookup } from './cloudflared-release'

export type ResolvedCloudflaredBinary = {
  binaryPath: string
  binarySource: 'system' | 'managed'
}

export type ManagedCloudflaredOptions = {
  userDataPath: string
  platform: NodeJS.Platform
  arch: string
  findRelease: CloudflaredReleaseLookup
}

export type CloudflaredInstallOptions = ManagedCloudflaredOptions & {
  fetchFn: typeof fetch
  spawnProcess: ArtoriaTunnelSpawnFn
  retryDelaysMs: readonly number[]
  signal: AbortSignal
  onProgress: (percent: number) => void
}

const CONNECT_TIMEOUT_MS = 30_000
const EXTRACT_TIMEOUT_MS = 120_000

export class TunnelDownloadAbortedError extends Error {
  constructor() {
    super('Cloudflared download aborted.')
    this.name = 'TunnelDownloadAbortedError'
  }
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new TunnelDownloadAbortedError()
  }
}

/** Exit code, or null when the command could not start, was aborted or ran too long. */
function runBriefly(
  spawnProcess: ArtoriaTunnelSpawnFn,
  command: string,
  args: readonly string[],
  limits: { timeoutMs: number; signal?: AbortSignal }
): Promise<number | null> {
  return new Promise((resolve) => {
    let child: ChildProcess | null = null
    let settled = false
    const finish = (code: number | null): void => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      limits.signal?.removeEventListener('abort', cutOff)
      resolve(code)
    }
    const cutOff = (): void => {
      try {
        child?.kill()
      } catch {
        /* already exited */
      }
      finish(null)
    }
    const timer = setTimeout(cutOff, limits.timeoutMs)
    timer.unref?.()
    limits.signal?.addEventListener('abort', cutOff, { once: true })

    try {
      child = spawnProcess(command, args, {
        env: tunnelProcessEnv(),
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      })
    } catch {
      finish(null)
      return
    }
    for (const stream of [child.stdout, child.stderr]) {
      stream?.on('error', () => {})
      stream?.resume()
    }
    child.once('error', () => finish(null))
    child.once('exit', (code) => finish(code))
    child.once('close', (code) => finish(code))
  })
}

/** A cloudflared the person installed themselves; Artoria does not know which build it is. */
export async function probeSystemCloudflared(options: {
  platform: NodeJS.Platform
  spawnProcess: ArtoriaTunnelSpawnFn
  timeoutMs: number
}): Promise<string | null> {
  const binaryName = options.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'
  const code = await runBriefly(options.spawnProcess, binaryName, ['--version'], {
    timeoutMs: options.timeoutMs
  })
  return code === 0 ? binaryName : null
}

function managedCloudflaredBinaryPath(options: ManagedCloudflaredOptions): string {
  const name = options.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'
  return join(options.userDataPath, 'bin', name)
}

/** Path of the copy Artoria downloaded, only while its content is exactly the pinned release. */
export async function findVerifiedManagedCloudflared(
  options: ManagedCloudflaredOptions
): Promise<string | null> {
  const release = options.findRelease(options.platform, options.arch)
  if (!release) {
    return null
  }
  const binaryPath = managedCloudflaredBinaryPath(options)
  return (await fileSha256(binaryPath)) === release.binarySha256 ? binaryPath : null
}

async function downloadRelease(
  release: CloudflaredReleaseAsset,
  destination: string,
  options: CloudflaredInstallOptions
): Promise<void> {
  let lastPercent = 0
  options.onProgress(0)
  try {
    await downloadVerifiedArchive(
      {
        label: 'cloudflared',
        url: release.url,
        archiveSha256: release.downloadSha256,
        maxArchiveBytes: release.downloadBytes
      },
      destination,
      options.fetchFn,
      options.signal,
      options.retryDelaysMs,
      (bytes) => {
        const percent = Math.min(100, Math.round((bytes / release.downloadBytes) * 100))
        if (percent !== lastPercent) {
          lastPercent = percent
          options.onProgress(percent)
        }
      },
      CONNECT_TIMEOUT_MS
    )
  } catch (error) {
    throwIfAborted(options.signal)
    throw new TunnelStartError(downloadFailureCode(error), { cause: error })
  }
}

function downloadFailureCode(
  error: unknown
): 'download_mismatch' | 'install_failed' | 'download_failed' {
  if (error instanceof ReleaseMismatchError) {
    return 'download_mismatch'
  }
  const savingFailed =
    error instanceof Error &&
    'syscall' in error &&
    (error.syscall === 'open' || error.syscall === 'write')
  return savingFailed ? 'install_failed' : 'download_failed'
}

async function unpackBinary(
  release: CloudflaredReleaseAsset,
  archivePath: string,
  extractDir: string,
  options: CloudflaredInstallOptions
): Promise<string> {
  await mkdir(extractDir)
  const code = await runBriefly(
    options.spawnProcess,
    'tar',
    ['-xzf', archivePath, '-C', extractDir],
    { timeoutMs: EXTRACT_TIMEOUT_MS, signal: options.signal }
  )
  throwIfAborted(options.signal)
  const binaryPath = join(extractDir, 'cloudflared')
  const digest = code === 0 ? await fileSha256(binaryPath) : null
  if (digest === null) {
    throw new TunnelStartError('extract_failed')
  }
  if (digest !== release.binarySha256) {
    throw new TunnelStartError('download_mismatch')
  }
  return binaryPath
}

/** Downloads the pinned release and puts it in place only after its digest matched. */
export async function installManagedCloudflared(options: CloudflaredInstallOptions): Promise<void> {
  const release = options.findRelease(options.platform, options.arch)
  if (!release) {
    throw new TunnelStartError('unsupported_platform')
  }
  throwIfAborted(options.signal)
  const stagingDir = join(options.userDataPath, 'bin', '.cloudflared-download')
  try {
    await rm(stagingDir, { recursive: true, force: true })
    await mkdir(stagingDir, { recursive: true })
    const downloadPath = join(stagingDir, 'download.part')
    await downloadRelease(release, downloadPath, options)
    throwIfAborted(options.signal)
    const verifiedPath =
      release.archive === 'tgz'
        ? await unpackBinary(release, downloadPath, join(stagingDir, 'extracted'), options)
        : downloadPath
    await chmod(verifiedPath, 0o755)
    throwIfAborted(options.signal)
    await rename(verifiedPath, managedCloudflaredBinaryPath(options))
  } catch (error) {
    throw error instanceof TunnelStartError || error instanceof TunnelDownloadAbortedError
      ? error
      : new TunnelStartError('install_failed', { cause: error })
  } finally {
    await rm(stagingDir, { recursive: true, force: true }).catch(() => {})
  }
}
