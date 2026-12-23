import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IpcMainInvokeEvent } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtoriaTunnelManager } from '../remote-tunnel/artoria-tunnel-manager'
import { FakeChildProcess, spawnWithProbe } from '../remote-tunnel/testing/fake-cloudflared'
import type { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import type { IpcHandleListener } from './lazy-ipc-handle-group'
import { registerMobileWebPairingHandlers } from './mobile-web-pairing-handlers'

const { onAppEvent } = vi.hoisted(() => ({ onAppEvent: vi.fn() }))
vi.mock('electron', () => ({
  app: { on: onAppEvent },
  BrowserWindow: { getAllWindows: () => [] }
}))

describe('leaving Artoria while the public tunnel runs', () => {
  let userDataPath: string
  let exitListenersBefore: NodeJS.ExitListener[]
  let cloudflared: FakeChildProcess

  const addedExitListeners = (): NodeJS.ExitListener[] =>
    process.listeners('exit').filter((listener) => !exitListenersBefore.includes(listener))

  beforeEach(async () => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-tunnel-relaunch-'))
    exitListenersBefore = process.listeners('exit')
    onAppEvent.mockClear()
    cloudflared = new FakeChildProcess({ autoExitOnKill: false })
    const handlers = new Map<string, IpcHandleListener>()
    registerMobileWebPairingHandlers(
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: starting the tunnel uses only these two.
      {
        getWebSocketEndpoint: () => 'ws://127.0.0.1:6768',
        setPublicTunnelReader: () => {}
      } as unknown as OrcaRuntimeRpcServer,
      {
        getDefaultRouteInterfaceNames: async () => null,
        tunnelManager: new ArtoriaTunnelManager({
          userDataPath,
          spawnProcess: spawnWithProbe(true, () => {
            queueMicrotask(() =>
              cloudflared.stderr.write('https://leaving-star-gate.trycloudflare.com\n')
            )
            return cloudflared
          })
        })
      },
      { handle: (channel, listener) => void handlers.set(channel, listener) }
    )
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this handler ignores the event.
    const started = await handlers.get('mobile:startPublicTunnel')!({} as IpcMainInvokeEvent)
    expect(started).toMatchObject({ state: 'running' })
  })

  afterEach(() => {
    for (const listener of addedExitListeners()) {
      process.removeListener('exit', listener)
    }
    rmSync(userDataPath, { recursive: true, force: true })
  })

  it('stops the tunnel on a restart from inside the app, which skips will-quit', () => {
    const [stopTunnel, ...others] = addedExitListeners()
    expect(others).toEqual([])
    stopTunnel!(0)

    // Checked at once: nothing that waits runs any more once the process exits.
    expect(cloudflared.signals).toEqual(['SIGTERM'])
  })

  it('stops it once when will-quit came first', () => {
    const [[event, onWillQuit]] = onAppEvent.mock.calls
    expect(event).toBe('will-quit')
    onWillQuit()
    addedExitListeners()[0]!(0)

    expect(cloudflared.signals).toEqual(['SIGTERM'])
  })
})
