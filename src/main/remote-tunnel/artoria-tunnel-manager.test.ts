import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ArtoriaPublicTunnelStatus } from '../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import {
  ArtoriaTunnelManager,
  extractQuickTunnelUrl,
  type ArtoriaTunnelSpawnFn
} from './artoria-tunnel-manager'
import { findCloudflaredRelease } from './cloudflared-release'
import { fakeRelease, FakeChildProcess } from './testing/fake-cloudflared'

function createStreamingResponse(chunks: readonly Uint8Array[], totalBytes?: number): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk)
      }
      controller.close()
    }
  })
  const headers = new Headers()
  if (totalBytes !== undefined) {
    headers.set('content-length', String(totalBytes))
  }
  return new Response(stream, { status: 200, headers })
}

describe('ArtoriaTunnelManager', () => {
  const tempDirs: string[] = []

  async function makeTempUserData(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'artoria-tunnel-test-'))
    tempDirs.push(dir)
    return dir
  }

  afterEach(async () => {
    vi.useRealTimers()
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()
      if (dir) {
        await rm(dir, { recursive: true, force: true })
      }
    }
  })

  it('extracts hyphenated Quick Tunnel URLs while ignoring api.trycloudflare.com', () => {
    expect(extractQuickTunnelUrl('INF Requesting https://api.trycloudflare.com/tunnel')).toBeNull()
    expect(
      extractQuickTunnelUrl('INF |  https://starlight-artoria-bridge-99.trycloudflare.com  |')
    ).toBe('https://starlight-artoria-bridge-99.trycloudflare.com')
  })

  it('uses system cloudflared when available on PATH, ignores api.trycloudflare.com, and is idempotent on the same port', async () => {
    const userDataPath = await makeTempUserData()
    const tunnelProc = new FakeChildProcess()
    const calls: { command: string; args: readonly string[] }[] = []

    const spawnProcess: ArtoriaTunnelSpawnFn = (command, args) => {
      calls.push({ command, args })
      if (args[0] === '--version') {
        const probe = new FakeChildProcess()
        queueMicrotask(() => probe.finish(0))
        return probe.asChildProcess()
      }
      queueMicrotask(() => {
        tunnelProc.stderr.write('2026-12-22 INF Calling https://api.trycloudflare.com\n')
        // Split URL across two chunks to verify cross-chunk buffering
        tunnelProc.stderr.write('2026-12-22 INF +--- https://astral-crown-')
        tunnelProc.stderr.write('link.trycloudflare.com ---+\n')
      })
      return tunnelProc.asChildProcess()
    }

    const fetchFn = vi.fn<typeof fetch>()
    const manager = new ArtoriaTunnelManager({
      userDataPath,
      platform: 'win32',
      arch: 'x64',
      spawnProcess,
      fetchFn
    })

    const observed: ArtoriaPublicTunnelStatus[] = []
    const unsubscribe = manager.onStatusChanged((status) => observed.push(status))

    const running = await manager.start(6768)
    expect(fetchFn).not.toHaveBeenCalled()
    expect(running.state).toBe('running')
    expect(running.binarySource).toBe('system')
    expect(running.localTargetUrl).toBe('http://127.0.0.1:6768')
    expect(running.publicUrl).toBe('https://astral-crown-link.trycloudflare.com')
    expect(running.startedAt).toEqual(expect.any(Number))
    expect(observed.map((s) => s.state)).toEqual(['starting', 'running'])

    expect(calls).toEqual([
      { command: 'cloudflared.exe', args: ['--version'] },
      {
        command: 'cloudflared.exe',
        args: [
          'tunnel',
          '--config',
          join(userDataPath, 'artoria-tunnel.yml'),
          '--url',
          'http://127.0.0.1:6768',
          '--no-autoupdate'
        ]
      }
    ])

    // Idempotent second call on same port does not respawn
    const second = await manager.start(6768)
    expect(second).toEqual(running)
    expect(calls).toHaveLength(2)

    const stopped = await manager.stop()
    expect(tunnelProc.killed).toBe(true)
    expect(stopped.state).toBe('idle')
    expect(stopped.publicUrl).toBeNull()
    unsubscribe()
  })

  it('uses an existing managed binary without downloading when system PATH lacks cloudflared', async () => {
    const userDataPath = await makeTempUserData()
    const binDir = join(userDataPath, 'bin')
    await mkdir(binDir, { recursive: true })
    const managedBinary = join(binDir, 'cloudflared')
    await writeFile(managedBinary, 'managed-binary')

    const tunnelProc = new FakeChildProcess()
    const spawnProcess: ArtoriaTunnelSpawnFn = (_command, args) => {
      if (args[0] === '--version') {
        const probe = new FakeChildProcess()
        queueMicrotask(() => probe.emit('error', new Error('ENOENT')))
        return probe.asChildProcess()
      }
      queueMicrotask(() => {
        tunnelProc.stdout.write('https://managed-nebula-gate.trycloudflare.com\n')
      })
      return tunnelProc.asChildProcess()
    }

    const fetchFn = vi.fn<typeof fetch>()
    const manager = new ArtoriaTunnelManager({
      userDataPath,
      platform: 'linux',
      arch: 'x64',
      spawnProcess,
      fetchFn,
      findRelease: () => fakeRelease('managed-binary')
    })

    const status = await manager.start(6769)
    expect(fetchFn).not.toHaveBeenCalled()
    expect(status.state).toBe('running')
    expect(status.binarySource).toBe('managed')
    expect(status.publicUrl).toBe('https://managed-nebula-gate.trycloudflare.com')
    manager.dispose()
  })

  it('auto-downloads official Cloudflare release binary with progress reporting and atomic rename', async () => {
    const userDataPath = await makeTempUserData()
    const tunnelProc = new FakeChildProcess()

    const spawnProcess: ArtoriaTunnelSpawnFn = (_command, args) => {
      if (args[0] === '--version') {
        const probe = new FakeChildProcess()
        queueMicrotask(() => probe.emit('error', new Error('ENOENT')))
        return probe.asChildProcess()
      }
      queueMicrotask(() => {
        tunnelProc.stderr.write('https://downloaded-star-bridge.trycloudflare.com\n')
      })
      return tunnelProc.asChildProcess()
    }

    const chunkA = new TextEncoder().encode('binary-half-1-')
    const chunkB = new TextEncoder().encode('binary-half-2!')
    const total = chunkA.byteLength + chunkB.byteLength
    const fetchFn = vi.fn<typeof fetch>(async (input) => {
      expect(String(input)).toBe(
        'https://github.com/cloudflare/cloudflared/releases/download/2026.12.2/cloudflared-linux-arm64'
      )
      return createStreamingResponse([chunkA, chunkB], total)
    })

    const manager = new ArtoriaTunnelManager({
      userDataPath,
      platform: 'linux',
      arch: 'arm64',
      spawnProcess,
      fetchFn,
      findRelease: (platform, arch) =>
        fakeRelease('binary-half-1-binary-half-2!', {
          url: findCloudflaredRelease(platform, arch)?.url
        })
    })

    const progressValues: (number | null)[] = []
    manager.onStatusChanged((s) => {
      if (s.state === 'downloading') {
        progressValues.push(s.downloadProgressPercent)
      }
    })

    const status = await manager.start(7001)
    expect(status.state).toBe('running')
    expect(status.binarySource).toBe('managed')
    expect(status.publicUrl).toBe('https://downloaded-star-bridge.trycloudflare.com')
    expect(progressValues[0]).toBe(0)
    expect(progressValues).toContain(50)
    expect(progressValues.at(-1)).toBe(100)

    const installedPath = join(userDataPath, 'bin', 'cloudflared')
    const contents = await readFile(installedPath, 'utf8')
    expect(contents).toBe('binary-half-1-binary-half-2!')
    await expect(readdir(join(userDataPath, 'bin'))).resolves.toEqual(['cloudflared'])
    manager.dispose()
  })

  it('extracts darwin .tgz via tar and surfaces brew install guidance if tar fails', async () => {
    const userDataPath = await makeTempUserData()
    let tarShouldFail = true

    const spawnProcess: ArtoriaTunnelSpawnFn = (command, args) => {
      if (args[0] === '--version') {
        const probe = new FakeChildProcess()
        queueMicrotask(() => probe.emit('error', new Error('ENOENT')))
        return probe.asChildProcess()
      }
      if (command === 'tar') {
        const tarProc = new FakeChildProcess()
        const extractDir = args[3] ?? ''
        queueMicrotask(() => {
          if (tarShouldFail) {
            tarProc.finish(1)
            return
          }
          void writeFile(join(extractDir, 'cloudflared'), 'darwin-binary').then(() =>
            tarProc.finish(0)
          )
        })
        return tarProc.asChildProcess()
      }
      const tunnelProc = new FakeChildProcess()
      queueMicrotask(() => {
        tunnelProc.stderr.write('https://darwin-golden-tunnel.trycloudflare.com\n')
      })
      return tunnelProc.asChildProcess()
    }

    const fetchFn = vi.fn<typeof fetch>(async (input) => {
      expect(String(input)).toBe(
        'https://github.com/cloudflare/cloudflared/releases/download/2026.12.2/cloudflared-darwin-arm64.tgz'
      )
      return createStreamingResponse([new Uint8Array([1, 2, 3, 4])], 4)
    })

    const manager = new ArtoriaTunnelManager({
      userDataPath,
      platform: 'darwin',
      arch: 'arm64',
      spawnProcess,
      fetchFn,
      findRelease: (platform, arch) =>
        fakeRelease(new Uint8Array([1, 2, 3, 4]), {
          archive: 'tgz',
          binary: 'darwin-binary',
          url: findCloudflaredRelease(platform, arch)?.url
        })
    })

    const failed = await manager.start(6768)
    expect(failed.state).toBe('error')
    expect(failed.errorMessage).toContain('brew install cloudflared')

    tarShouldFail = false
    const succeeded = await manager.start(6768)
    expect(succeeded.state).toBe('running')
    expect(succeeded.publicUrl).toBe('https://darwin-golden-tunnel.trycloudflare.com')
    manager.dispose()
  })

  it('transitions to error when cloudflared exits early or times out before printing a URL', async () => {
    const userDataPath = await makeTempUserData()
    let mode: 'early-exit' | 'hang' = 'early-exit'
    let hangingChild: FakeChildProcess | null = null

    const spawnProcess: ArtoriaTunnelSpawnFn = (_command, args) => {
      if (args[0] === '--version') {
        const probe = new FakeChildProcess()
        queueMicrotask(() => probe.finish(0))
        return probe.asChildProcess()
      }
      const proc = new FakeChildProcess()
      if (mode === 'early-exit') {
        queueMicrotask(() => {
          proc.stderr.write('ERR failed to reach edge\n')
          proc.finish(1)
        })
      } else {
        hangingChild = proc
      }
      return proc.asChildProcess()
    }

    const manager = new ArtoriaTunnelManager({
      userDataPath,
      platform: 'linux',
      arch: 'x64',
      spawnProcess,
      startupTimeoutMs: 60
    })

    const earlyExit = await manager.start(6768)
    expect(earlyExit.state).toBe('error')
    expect(earlyExit.publicUrl).toBeNull()
    expect(earlyExit.errorCode).toBe('edge_unreachable')
    expect(earlyExit.errorMessage).toBe(
      'cloudflared could not reach Cloudflare. Check your network or proxy and retry.'
    )

    mode = 'hang'
    const timedOut = await manager.start(6768)
    expect(timedOut.state).toBe('error')
    expect(timedOut.errorMessage).toContain('Timed out')
    expect(hangingChild).not.toBeNull()
    expect(hangingChild!.killed).toBe(true)
  })
})
