import type { ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import type { IpcMainInvokeEvent } from 'electron'
import { afterEach, describe, expect, it } from 'vitest'
import type { ArtoriaPublicTunnelStatus } from '../../shared/remote-runtime/tunnel/artoria-tunnel-types'
import {
  ArtoriaTunnelManager,
  type ArtoriaTunnelSpawnFn
} from '../remote-tunnel/artoria-tunnel-manager'
import { OrcaRuntimeService } from '../runtime/orca-runtime'
import { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import type { IpcHandleListener, IpcHandleRegistrar } from './lazy-ipc-handle-group'
import { registerMobileHandlers } from './mobile'

class MockChildProcess extends EventEmitter {
  readonly stdout = new PassThrough()
  readonly stderr = new PassThrough()
  exitCode: number | null = null
  signalCode: NodeJS.Signals | null = null
  killed = false

  kill(): boolean {
    this.killed = true
    this.signalCode = 'SIGTERM'
    queueMicrotask(() => {
      this.emit('exit', null, 'SIGTERM')
      this.emit('close', null, 'SIGTERM')
    })
    return true
  }

  asChildProcess(): ChildProcess {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: Test double implements the ChildProcess surface ArtoriaTunnelManager reads.
    return this as unknown as ChildProcess
  }
}

describe('mobile IPC web pairing QR and public tunnel handlers', () => {
  const dirs: string[] = []

  afterEach(() => {
    while (dirs.length > 0) {
      const dir = dirs.pop()
      if (dir) {
        rmSync(dir, { recursive: true, force: true })
      }
    }
  })

  it('manages public tunnel lifecycle and mints direct-to-web QR offers without widening loopback bind', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'artoria-mobile-ipc-tunnel-'))
    dirs.push(userDataPath)

    const server = new OrcaRuntimeRpcServer({
      runtime: new OrcaRuntimeService(),
      userDataPath,
      enableWebSocket: true,
      wsPort: 0,
      webClientRoot: userDataPath
    })
    await server.start()

    try {
      const handlers = new Map<string, IpcHandleListener>()
      const ipc: IpcHandleRegistrar = {
        handle(channel, listener) {
          handlers.set(channel, listener)
        }
      }

      const tunnelProc = new MockChildProcess()
      const spawnProcess: ArtoriaTunnelSpawnFn = (_cmd, args) => {
        if (args[0] === '--version') {
          const probe = new MockChildProcess()
          queueMicrotask(() => {
            probe.exitCode = 0
            probe.emit('exit', 0, null)
            probe.emit('close', 0, null)
          })
          return probe.asChildProcess()
        }
        queueMicrotask(() => {
          tunnelProc.stderr.write('https://artoria-celestial-link.trycloudflare.com\n')
        })
        return tunnelProc.asChildProcess()
      }

      const tunnelManager = new ArtoriaTunnelManager({
        userDataPath,
        platform: 'win32',
        arch: 'x64',
        spawnProcess
      })
      const broadcasted: ArtoriaPublicTunnelStatus[] = []
      let willQuitCleanup: (() => void) | undefined

      registerMobileHandlers(
        server,
        {
          firewallEnvironment: {
            platform: 'win32',
            isPackaged: false,
            executablePath: process.execPath,
            systemRoot: process.env.SystemRoot
          },
          tunnelManager,
          broadcastPublicTunnelStatus: (status) => broadcasted.push(status),
          registerWillQuit: (cleanup) => {
            willQuitCleanup = cleanup
          },
          encodePairingQr: async (url) => ({
            ok: true,
            qrDataUrl: `data:image/png;base64,${Buffer.from(url).toString('base64')}`,
            qrSize: 256
          })
        },
        ipc
      )

      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: These IPC handlers ignore the _event parameter during direct unit invocation.
      const fakeEvent = {} as IpcMainInvokeEvent

      // Before tunnel starts, usePublicTunnel returns tunnel_not_running
      const notRunning = await handlers.get('mobile:getWebPairingQR')!(fakeEvent, {
        usePublicTunnel: true
      })
      expect(notRunning).toEqual({
        available: false,
        reason: 'tunnel_not_running',
        guidance: 'Start the Artoria public HTTPS tunnel first.'
      })

      const started = await handlers.get('mobile:startPublicTunnel')!(fakeEvent)
      expect(started).toMatchObject({
        state: 'running',
        publicUrl: 'https://artoria-celestial-link.trycloudflare.com',
        binarySource: 'system'
      })
      expect(broadcasted.map((s) => s.state)).toContain('running')

      const qrResult = await handlers.get('mobile:getWebPairingQR')!(fakeEvent, {
        usePublicTunnel: true
      })
      expect(qrResult).toMatchObject({
        available: true,
        qrSize: 256,
        endpoint: 'wss://artoria-celestial-link.trycloudflare.com'
      })
      if (
        qrResult &&
        typeof qrResult === 'object' &&
        'available' in qrResult &&
        qrResult.available === true &&
        'artoriaPairingUrl' in qrResult &&
        typeof qrResult.artoriaPairingUrl === 'string' &&
        'webClientUrl' in qrResult &&
        typeof qrResult.webClientUrl === 'string'
      ) {
        expect(qrResult.artoriaPairingUrl.startsWith('artoria://pair?code=')).toBe(true)
        expect(
          qrResult.webClientUrl.startsWith(
            'https://artoria-celestial-link.trycloudflare.com/web-index.html#pairing='
          )
        ).toBe(true)
      }

      // Loopback bind remained untouched when minting outbound tunnel offer
      expect(server.getBoundWebSocketHost()).toBe('127.0.0.1')

      const stopped = await handlers.get('mobile:stopPublicTunnel')!(fakeEvent)
      expect(stopped).toMatchObject({ state: 'idle', publicUrl: null })

      expect(willQuitCleanup).toBeTypeOf('function')
      willQuitCleanup?.()
    } finally {
      await server.stop()
    }
  })
})
