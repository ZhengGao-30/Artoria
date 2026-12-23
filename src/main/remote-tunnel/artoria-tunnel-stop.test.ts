import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ArtoriaPublicTunnelStatus } from '../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import { ArtoriaTunnelManager, type ArtoriaTunnelManagerOptions } from './artoria-tunnel-manager'
import { FakeChildProcess, spawnWithProbe } from './testing/fake-cloudflared'

const PUBLIC_URL = 'https://steady-crown-link.trycloudflare.com'
let userDataPath: string

function createManager(
  children: FakeChildProcess[],
  options: Partial<ArtoriaTunnelManagerOptions> = {}
): { manager: ArtoriaTunnelManager; statuses: ArtoriaPublicTunnelStatus[] } {
  let next = 0
  const manager = new ArtoriaTunnelManager({
    userDataPath,
    platform: 'linux',
    arch: 'x64',
    stopTimeouts: { graceMs: 20, killMs: 20 },
    spawnProcess: spawnWithProbe(true, () => {
      const child = children[next++]
      if (!child) {
        throw new Error('no more fake processes')
      }
      queueMicrotask(() => child.stderr.write(`${PUBLIC_URL}\n`))
      return child
    }),
    ...options
  })
  const statuses: ArtoriaPublicTunnelStatus[] = []
  manager.onStatusChanged((status) => statuses.push(status))
  return { manager, statuses }
}

describe('stopping the public tunnel', () => {
  beforeEach(() => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-tunnel-stop-'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    rmSync(userDataPath, { recursive: true, force: true })
  })

  it('never reports a process that will not exit as stopped, and lets the person retry', async () => {
    const child = new FakeChildProcess({ autoExitOnKill: false })
    const { manager, statuses } = createManager([child])
    await manager.start(6768)

    const stopped = await manager.stop()
    expect(child.signals).toEqual(['SIGTERM', 'SIGKILL'])
    expect(stopped).toMatchObject({
      state: 'running',
      errorCode: 'stop_failed',
      publicUrl: PUBLIC_URL
    })
    expect(statuses.map((status) => status.state)).not.toContain('idle')

    const retry = manager.stop()
    child.finish(0)
    await expect(retry).resolves.toMatchObject({ state: 'idle', errorCode: null, publicUrl: null })
  })

  it('reports the tunnel as stopped when a process that would not stop ends later', async () => {
    const child = new FakeChildProcess({ autoExitOnKill: false })
    const { manager } = createManager([child])
    await manager.start(6768)
    await manager.stop()

    child.finish(0)
    expect(manager.getStatus()).toMatchObject({ state: 'idle', errorCode: null, publicUrl: null })
  })

  it('does not start a second tunnel beside one that will not stop', async () => {
    const stuck = new FakeChildProcess({ autoExitOnKill: false })
    const next = new FakeChildProcess()
    const { manager } = createManager([stuck, next])
    await manager.start(6768)
    await manager.stop()

    await expect(manager.start(6768)).resolves.toMatchObject({ errorCode: 'stop_failed' })
    await expect(manager.start(6769)).resolves.toMatchObject({ errorCode: 'stop_failed' })
    stuck.finish(0)
    await expect(manager.start(6769)).resolves.toMatchObject({
      state: 'running',
      localTargetUrl: 'http://127.0.0.1:6769'
    })
    await manager.stop()
  })

  it('stops when the process has already exited without any further event', async () => {
    const child = new FakeChildProcess({ autoExitOnKill: false })
    const { manager } = createManager([child])
    await manager.start(6768)
    child.exitCode = 1

    await expect(manager.stop()).resolves.toMatchObject({ state: 'idle', publicUrl: null })
    expect(child.killed).toBe(false)
    await expect(manager.stop()).resolves.toMatchObject({ state: 'idle' })
  })

  it('kills the whole Windows process tree before the process itself', async () => {
    const child = new FakeChildProcess({ autoExitOnKill: false })
    const killTree = vi.fn(async (pid: number) => {
      expect(pid).toBe(4242)
      expect(child.killed).toBe(false)
      child.finish(1)
      return true
    })
    const { manager } = createManager([child], {
      platform: 'win32',
      processTree: { killTree }
    })
    await manager.start(6768)

    await expect(manager.stop()).resolves.toMatchObject({ state: 'idle' })
    expect(killTree).toHaveBeenCalledOnce()
  })

  it('does not trust a launcher exit when the program it started may still run', async () => {
    const launcher = new FakeChildProcess({ autoExitOnKill: false })
    const { manager } = createManager([launcher], {
      platform: 'win32',
      processTree: { killTree: async () => false }
    })
    await manager.start(6768)
    const stopping = manager.stop()
    await vi.waitFor(() => expect(launcher.killed).toBe(true))
    launcher.exitCode = 1
    launcher.emit('exit', 1, null)

    await expect(stopping).resolves.toMatchObject({ state: 'running', errorCode: 'stop_failed' })
    // Its output closes only when the program holding it has ended too.
    launcher.emit('close', 1, null)
    expect(manager.getStatus().state).toBe('idle')
  })

  it('takes back a launcher exit when the tree kill reports afterwards that it failed', async () => {
    const launcher = new FakeChildProcess({ autoExitOnKill: false })
    const { manager, statuses } = createManager([launcher], {
      platform: 'win32',
      stopTimeouts: { graceMs: 200, killMs: 200 },
      processTree: {
        killTree: async () => {
          launcher.exitCode = 1
          launcher.emit('exit', 1, null)
          return false
        }
      }
    })
    await manager.start(6768)

    await expect(manager.stop()).resolves.toMatchObject({
      state: 'running',
      errorCode: 'stop_failed'
    })
    expect(statuses.map((status) => status.state)).not.toContain('idle')
    launcher.emit('close', 1, null)
    expect(manager.getStatus().state).toBe('idle')
  })

  it('stops a launcher on macOS and Linux together with the program it started', async () => {
    const launcher = new FakeChildProcess({ autoExitOnKill: false })
    let groupAlive = true
    const signal = vi.fn()
    const { manager } = createManager([launcher], {
      processTree: { group: { signal, exists: () => groupAlive } }
    })
    await manager.start(6768)

    const stopping = manager.stop()
    launcher.signalCode = 'SIGTERM'
    launcher.emit('exit', null, 'SIGTERM')
    await expect(stopping).resolves.toMatchObject({ state: 'running', errorCode: 'stop_failed' })
    expect(signal.mock.calls.map(([, name]) => name)).toEqual(['SIGTERM', 'SIGKILL'])
    expect(launcher.signals).toEqual([])

    groupAlive = false
    await expect(manager.stop()).resolves.toMatchObject({ state: 'idle', publicUrl: null })
  })

  it('does not treat a failed signal as an exit', async () => {
    const child = new FakeChildProcess()
    const { manager } = createManager([child])
    await manager.start(6768)

    child.emit('error', new Error('kill EPERM'))
    expect(manager.getStatus()).toMatchObject({ state: 'running', publicUrl: PUBLIC_URL })
    await expect(manager.stop()).resolves.toMatchObject({ state: 'idle' })
  })

  it('reports a slow start as failed only once that process is gone', async () => {
    const silent = new FakeChildProcess({ autoExitOnKill: false })
    const { manager, statuses } = createManager([], {
      startupTimeoutMs: 20,
      spawnProcess: spawnWithProbe(true, () => silent)
    })

    await expect(manager.start(6768)).resolves.toMatchObject({
      state: 'running',
      errorCode: 'stop_failed',
      publicUrl: null
    })
    expect(statuses.map((status) => status.state)).not.toContain('error')
    silent.finish(0)
    expect(manager.getStatus().state).toBe('idle')
  })

  it('shares one stop between callers', async () => {
    const child = new FakeChildProcess()
    const { manager } = createManager([child])
    await manager.start(6768)

    const [first, second] = await Promise.all([manager.stop(), manager.stop()])
    expect(first).toEqual(second)
    expect(child.signals).toHaveLength(1)
  })
})
