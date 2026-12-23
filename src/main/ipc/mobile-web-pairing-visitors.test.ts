// Real sockets on loopback, where cloudflared's visitors arrive too. No tunnel is opened.
import '../runtime/rpc/dispatch/testing/unused-default-rpc-methods.test-fixture'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IpcMainInvokeEvent } from 'electron'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeTreeSync } from '../../shared/file-write/windows-transient-lock-removal'
import type { RuntimeAccessGrant } from '../../shared/remote-runtime/host-catalog/runtime-access-grants'
import type { DesktopPairingNotification } from '../../shared/remote-runtime/pairing/desktop-pairing-notification'
import { decodePairingOffer } from '../../shared/remote-runtime/pairing/pairing'
import { exchangeRemotePairingTicket } from '../../shared/remote-runtime/pairing/remote-pairing-ticket-exchange'
import { PAIRING_TICKET_EXCHANGE_RUNTIME_CAPABILITIES } from '../../shared/remote-runtime/pairing/ticket-exchange-capability'
import { ArtoriaTunnelManager } from '../remote-tunnel/artoria-tunnel-manager'
import { FakeChildProcess, spawnWithProbe } from '../remote-tunnel/testing/fake-cloudflared'
import { OrcaRuntimeService } from '../runtime/orca-runtime'
import { OrchestrationDb } from '../runtime/orchestration/db/orchestration-db'
import { STATUS_METHODS } from '../runtime/rpc/methods/host-management/status'
import { PAIRING_METHODS } from '../runtime/rpc/methods/pairing/pairing'
import {
  connectToHost,
  KeyedClient
} from '../runtime/rpc/server/pairing/paired-client.test-fixture'
import { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import type { IpcHandleListener } from './lazy-ipc-handle-group'
import { registerMobileHandlers } from './mobile'

const TUNNEL_URL = 'https://visiting-star-gate.trycloudflare.com'

let userDataPath: string
let server: OrcaRuntimeRpcServer
let handlers: Map<string, IpcHandleListener>
let notices: DesktopPairingNotification[]

const call = (channel: string): Promise<unknown> =>
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: these handlers ignore the event.
  Promise.resolve(handlers.get(channel)!({} as IpcMainInvokeEvent))

function createLink(): { deviceId: string; pairingUrl: string } {
  const offer = server.createPairingOffer({
    address: '127.0.0.1',
    scope: 'runtime',
    reach: 'this-computer',
    rotate: true
  })
  if (!offer.available) {
    throw new Error(offer.reason)
  }
  return offer
}

/** Opens a new link with these request headers and answers with what the notice says about it. */
async function sourceShownFor(headers?: Record<string, string>): Promise<unknown> {
  const link = createLink()
  const { deviceToken } = decodePairingOffer(link.pairingUrl)
  const { session } = await connectToHost(server, { deviceToken }, headers)
  session!.close()
  const notice = notices.find((known) => known.deviceId === link.deviceId)
  return notice?.kind === 'device-paired' ? notice.source : notice
}

async function grantOf(deviceId: string): Promise<RuntimeAccessGrant | undefined> {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this is the handler's declared answer.
  const { grants } = (await call('mobile:listRuntimeAccessGrants')) as {
    grants: RuntimeAccessGrant[]
  }
  return grants.find((grant) => grant.deviceId === deviceId)
}

beforeEach(async () => {
  userDataPath = mkdtempSync(join(tmpdir(), 'artoria-tunnel-visitors-'))
  const runtime = new OrcaRuntimeService()
  // A database file would stay open and keep Windows from deleting the test's folder.
  runtime.setOrchestrationDb(new OrchestrationDb(':memory:'))
  server = new OrcaRuntimeRpcServer({
    runtime,
    methods: [...PAIRING_METHODS, ...STATUS_METHODS],
    userDataPath,
    enableWebSocket: true,
    wsPort: 0,
    pinnedBindHost: '127.0.0.1'
  })
  notices = []
  server.setOnDesktopPairingNotification((notice) => notices.push(notice))
  await server.start()
  handlers = new Map()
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
        spawnProcess: spawnWithProbe(true, () => {
          const child = new FakeChildProcess()
          queueMicrotask(() => child.stderr.write(`${TUNNEL_URL}\n`))
          return child
        })
      }),
      broadcastPublicTunnelStatus: () => {},
      registerWillQuit: () => {}
    },
    { handle: (channel, listener) => void handlers.set(channel, listener) }
  )
})

afterEach(async () => {
  await call('mobile:stopPublicTunnel')
  await server.stop()
  removeTreeSync(userDataPath)
})

describe('the notice about a newly connected device', () => {
  it('never calls a visitor of the public tunnel this computer', async () => {
    expect(await sourceShownFor()).toBe('loopback')

    await expect(call('mobile:startPublicTunnel')).resolves.toMatchObject({ state: 'running' })
    expect(await sourceShownFor({ 'Cf-Connecting-Ip': '203.0.113.9' })).toBe('public-tunnel')
    expect(await sourceShownFor({ Origin: TUNNEL_URL })).toBe('public-tunnel')
    expect(await sourceShownFor()).toBe('loopback-or-tunnel')

    await call('mobile:stopPublicTunnel')
    expect(await sourceShownFor()).toBe('loopback')
  })

  it('gives nobody access or other rights for the header', async () => {
    const headers = { 'Cf-Connecting-Ip': '127.0.0.1' }
    const stranger = await connectToHost(server, { deviceToken: 'ab'.repeat(24) }, headers)
    expect(stranger.refusal).toBe('unauthorized')

    const { deviceToken } = decodePairingOffer(createLink().pairingUrl)
    for (const sent of [headers, undefined]) {
      const { session } = await connectToHost(server, { deviceToken }, sent)
      await expect(session!.call('pairing.listDevices')).rejects.toThrow('forbidden')
      session!.close()
    }
  })
})

describe('a link in the list of browser access', () => {
  it('is used up once a browser signs in with a key it saved', async () => {
    const link = createLink()
    const browser = new KeyedClient(() => server, link, true)
    expect(await grantOf(link.deviceId)).not.toHaveProperty('linkUsedUp')
    expect(await browser.openLink()).toBeNull()
    expect(await grantOf(link.deviceId)).not.toHaveProperty('linkUsedUp')

    expect(await browser.signIn()).toBeNull()
    expect(await grantOf(link.deviceId)).toMatchObject({ linkUsedUp: true })
    expect(await grantOf(browser.deviceId)).not.toHaveProperty('linkUsedUp')
    expect(await browser.openLink()).toBe('unauthorized')
  })

  it('stays usable for a browser that keeps its key only for the session', async () => {
    const link = createLink()
    const browser = new KeyedClient(() => server, link, false)
    expect(await browser.openLink()).toBeNull()
    expect(await browser.signIn()).toBeNull()

    expect(await grantOf(link.deviceId)).not.toHaveProperty('linkUsedUp')
    expect(await browser.openLink()).toBeNull()
  })

  it('is used up once a desktop swapped it for its own token', async () => {
    const link = createLink()
    const saved = await exchangeRemotePairingTicket({
      pairingCode: link.pairingUrl,
      offer: decodePairingOffer(link.pairingUrl),
      hostCapabilities: PAIRING_TICKET_EXCHANGE_RUNTIME_CAPABILITIES
    })
    const signIn = async (code: string): Promise<string | null> => {
      const { deviceToken } = decodePairingOffer(code)
      const { refusal, session } = await connectToHost(server, { deviceToken })
      session?.close()
      return refusal
    }
    expect(await signIn(saved)).toBeNull()

    expect(await grantOf(link.deviceId)).toMatchObject({ linkUsedUp: true })
    expect(await signIn(link.pairingUrl)).toBe('unauthorized')
  })
})
