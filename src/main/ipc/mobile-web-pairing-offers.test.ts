import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IpcMainInvokeEvent } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtoriaTunnelManager } from '../remote-tunnel/artoria-tunnel-manager'
import { FakeChildProcess, spawnWithProbe } from '../remote-tunnel/testing/fake-cloudflared'
import { OrcaRuntimeService } from '../runtime/orca-runtime'
import { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import type { IpcHandleListener } from './lazy-ipc-handle-group'
import { registerMobileHandlers } from './mobile'

const LAN_ADDRESS = '192.168.40.12'

type WebOffer = { available: boolean; deviceId?: string; reason?: string; endpoint?: string }

describe('web pairing offers', () => {
  let userDataPath: string
  let servers: OrcaRuntimeRpcServer[]
  let tunnelProcess: FakeChildProcess

  beforeEach(() => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-web-offers-'))
    servers = []
    tunnelProcess = new FakeChildProcess({ autoExitOnKill: false })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(async () => {
    await Promise.all(servers.map((server) => server.stop()))
    vi.restoreAllMocks()
    rmSync(userDataPath, { recursive: true, force: true })
  })

  async function launch(options: { webClient?: boolean } = {}): Promise<{
    server: OrcaRuntimeRpcServer
    widen: ReturnType<typeof vi.fn>
    call: (channel: string, args?: unknown) => Promise<unknown>
    offer: (args: Record<string, unknown>) => Promise<WebOffer>
  }> {
    const server = new OrcaRuntimeRpcServer({
      runtime: new OrcaRuntimeService(),
      userDataPath,
      enableWebSocket: true,
      wsPort: 0,
      ...(options.webClient === false ? {} : { webClientRoot: userDataPath })
    })
    servers.push(server)
    await server.start()
    // The real one would listen on every interface of the computer running this test.
    const widen = vi.fn(async () => {})
    server.ensureNetworkExposure = widen

    const handlers = new Map<string, IpcHandleListener>()
    registerMobileHandlers(
      server,
      {
        firewallEnvironment: {
          platform: 'win32',
          isPackaged: false,
          executablePath: process.execPath,
          systemRoot: process.env.SystemRoot
        },
        tunnelManager: new ArtoriaTunnelManager({
          userDataPath,
          stopTimeouts: { graceMs: 10, killMs: 10 },
          spawnProcess: spawnWithProbe(true, () => {
            queueMicrotask(() =>
              tunnelProcess.stderr.write('https://loopback-crown-link.trycloudflare.com\n')
            )
            return tunnelProcess
          })
        }),
        broadcastPublicTunnelStatus: () => {},
        registerWillQuit: () => {},
        getDefaultRouteInterfaceNames: async () => null,
        encodePairingQr: async () => ({ ok: true, qrDataUrl: 'data:image/png;base64,', qrSize: 1 })
      },
      { handle: (channel, listener) => void handlers.set(channel, listener) }
    )
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: These handlers ignore the event.
    const event = {} as IpcMainInvokeEvent
    const call = async (channel: string, args?: unknown): Promise<unknown> =>
      handlers.get(channel)!(event, args)
    return {
      server,
      widen,
      call,
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: The handler returns this shape; each test checks the fields it reads.
      offer: async (args) => (await call('mobile:getWebPairingQR', args)) as WebOffer
    }
  }

  it('keeps later starts on loopback after a tunnel pairing that followed a network offer', async () => {
    const first = await launch()
    const network = await first.offer({ address: LAN_ADDRESS, reach: 'network' })
    expect(network.available).toBe(true)
    expect(first.widen).toHaveBeenCalledOnce()

    await first.call('mobile:startPublicTunnel')
    const tunnel = await first.offer({ usePublicTunnel: true })
    expect(tunnel).toMatchObject({
      available: true,
      endpoint: 'wss://loopback-crown-link.trycloudflare.com'
    })
    expect(tunnel.deviceId).not.toBe(network.deviceId)
    expect(first.widen).toHaveBeenCalledOnce()

    first.server.getDeviceRegistry()!.updateLastSeen(tunnel.deviceId!)
    await first.server.stop()

    const second = await launch()
    expect(second.server.getDeviceRegistry()!.getDevice(tunnel.deviceId!)).toMatchObject({
      pairingReach: 'this-computer',
      lastSeenAt: expect.any(Number)
    })
    expect(second.server.getBoundWebSocketHost()).toBe('127.0.0.1')
  })

  it('does not widen a tunnel link when a network link is made after it', async () => {
    const { server, call, offer } = await launch()
    await call('mobile:startPublicTunnel')
    const tunnel = await offer({ usePublicTunnel: true })
    const network = await offer({ address: LAN_ADDRESS, reach: 'network' })

    const registry = server.getDeviceRegistry()!
    expect(network.deviceId).not.toBe(tunnel.deviceId)
    expect(registry.getDevice(tunnel.deviceId!)?.pairingReach).toBe('this-computer')
    expect(registry.getDevice(network.deviceId!)?.pairingReach).toBe('network')
    // Each kind of link is still reused while it is unused.
    expect((await offer({ usePublicTunnel: true })).deviceId).toBe(tunnel.deviceId)
    expect((await offer({ address: LAN_ADDRESS, reach: 'network' })).deviceId).toBe(
      network.deviceId
    )
  })

  it('opens no port and stores no link when the web client is missing', async () => {
    const { server, widen, call, offer } = await launch({ webClient: false })
    await call('mobile:startPublicTunnel')

    for (const args of [{ address: LAN_ADDRESS, reach: 'network' }, { usePublicTunnel: true }]) {
      expect(await offer(args)).toMatchObject({
        available: false,
        reason: 'web_client_unavailable'
      })
    }
    expect(widen).not.toHaveBeenCalled()
    expect(server.getDeviceRegistry()!.listDevices()).toEqual([])
  })

  it('makes no new links for a tunnel that could not be stopped', async () => {
    const { server, call, offer } = await launch()
    await call('mobile:startPublicTunnel')
    expect(await call('mobile:stopPublicTunnel')).toMatchObject({
      state: 'running',
      errorCode: 'stop_failed'
    })

    expect(await offer({ usePublicTunnel: true })).toMatchObject({
      available: false,
      reason: 'tunnel_not_running'
    })
    expect(server.getDeviceRegistry()!.listDevices()).toEqual([])
  })

  it('fails instead of answering "no devices" when the saved list cannot be read', async () => {
    writeFileSync(join(userDataPath, 'orca-devices.json'), '{ this is not a device list')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { server, call } = await launch()

    expect(server.getDeviceRegistry()!.isReadable()).toBe(false)
    await expect(call('mobile:listRuntimeAccessGrants')).rejects.toThrow('could not be read')
    await expect(call('mobile:listDevices')).rejects.toThrow('could not be read')
  })

  it('answers with an empty list when there really are no devices', async () => {
    const { call } = await launch()
    await expect(call('mobile:listRuntimeAccessGrants')).resolves.toEqual({ grants: [] })
    await expect(call('mobile:listDevices')).resolves.toEqual({ devices: [] })
  })
})
