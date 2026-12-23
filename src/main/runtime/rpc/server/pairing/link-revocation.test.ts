// Real sockets on loopback: a revoked browser cannot come back with the link it was paired by.
import '../../dispatch/testing/unused-default-rpc-methods.test-fixture'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeTreeSync } from '../../../../../shared/file-write/windows-transient-lock-removal'
import { decodePairingOffer } from '../../../../../shared/remote-runtime/pairing/pairing'
import { exchangeRemotePairingTicket } from '../../../../../shared/remote-runtime/pairing/remote-pairing-ticket-exchange'
import { PAIRING_TICKET_EXCHANGE_RUNTIME_CAPABILITIES } from '../../../../../shared/remote-runtime/pairing/ticket-exchange-capability'
import { OrcaRuntimeService } from '../../../orca-runtime'
import { OrchestrationDb } from '../../../orchestration/db/orchestration-db'
import { STATUS_METHODS } from '../../methods/host-management/status'
import { PAIRING_METHODS } from '../../methods/pairing/pairing'
import { OrcaRuntimeRpcServer } from '../runtime-rpc'
import { hasConnectedOverNetwork } from './device-entry'
import { KeyedClient, connectToHost } from './paired-client.test-fixture'

const LOOPBACK = '127.0.0.1'

let userDataPath: string
let server: OrcaRuntimeRpcServer

async function launch(options: { asInstalled?: boolean } = {}): Promise<void> {
  const runtime = new OrcaRuntimeService()
  // A database file would stay open and keep Windows from deleting the test's folder.
  runtime.setOrchestrationDb(new OrchestrationDb(':memory:'))
  server = new OrcaRuntimeRpcServer({
    runtime,
    methods: [...PAIRING_METHODS, ...STATUS_METHODS],
    userDataPath,
    enableWebSocket: true,
    wsPort: 0,
    // Network devices would open the port on every interface, so only a start without any goes unpinned.
    ...(options.asInstalled ? {} : { pinnedBindHost: LOOPBACK })
  })
  await server.start()
}

async function restart(options?: { asInstalled?: boolean }): Promise<void> {
  await server.stop()
  await launch(options)
}

function createLink(scope: 'mobile' | 'runtime' = 'runtime') {
  const offer = server.createPairingOffer({ address: LOOPBACK, scope, reach: 'network' })
  if (!offer.available) {
    throw new Error(offer.reason)
  }
  return offer
}

function sessionBrowser(link: { pairingUrl: string }): KeyedClient {
  return new KeyedClient(() => server, link, false)
}

function savedKeyClient(link: { pairingUrl: string }): KeyedClient {
  return new KeyedClient(() => server, link, true)
}

/** Another desktop: swaps the link's token for its own, as adding a remote computer does. */
async function pairDesktop(link: { pairingUrl: string }) {
  const saved = await exchangeRemotePairingTicket({
    pairingCode: link.pairingUrl,
    offer: decodePairingOffer(link.pairingUrl),
    hostCapabilities: PAIRING_TICKET_EXCHANGE_RUNTIME_CAPABILITIES
  })
  expect(saved).not.toBe(link.pairingUrl)
  return { signIn: () => signInWithToken(decodePairingOffer(saved).deviceToken) }
}

async function signInWithToken(deviceToken: string): Promise<string | null> {
  const { refusal, session } = await connectToHost(server, { deviceToken })
  await session?.call('status.get')
  session?.close()
  return refusal
}

function listedIds(): string[] {
  return server
    .getDeviceRegistry()!
    .listDevices()
    .map((device) => device.deviceId)
}

function opensPortAtNextStart(): boolean {
  return server.getDeviceRegistry()!.listDevices().some(hasConnectedOverNetwork)
}

describe('revoking a browser and the link it came in through', () => {
  beforeEach(async () => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-link-revocation-'))
    await launch()
  })

  afterEach(async () => {
    await server.stop()
    removeTreeSync(userDataPath)
  })

  it('refuses a session-only browser that opens its link again, at once and after a restart', async () => {
    const phoneLink = createLink('mobile')
    const phone = savedKeyClient(phoneLink)
    expect(await phone.openLink()).toBeNull()
    const desktop = await pairDesktop(createLink())
    const savedKey = savedKeyClient(createLink())
    expect(await savedKey.openLink()).toBeNull()
    const link = createLink()
    const browser = sessionBrowser(link)
    expect(await browser.openLink()).toBeNull()
    // A page load starts with the link again, so the link alone is what lets it in.
    expect(await browser.openLink()).toBeNull()
    expect(await browser.signIn()).toBeNull()
    const others = async () => [
      await phone.signIn(),
      await desktop.signIn(),
      await savedKey.signIn()
    ]
    expect(await others()).toEqual([null, null, null])

    expect(server.revokeRuntimeAccess(browser.deviceId)).toBe(true)
    expect(await browser.signIn()).toBe('device_revoked')
    expect(await browser.openLink()).toBe('unauthorized')
    expect(await others()).toEqual([null, null, null])

    await restart()
    expect(await browser.openLink()).toBe('unauthorized')
    expect(await browser.signIn()).toBe('device_revoked')
    expect(await others()).toEqual([null, null, null])
  })

  it('keeps another browser that came in through the same link connected and listed', async () => {
    const link = createLink()
    const revoked = sessionBrowser(link)
    const kept = sessionBrowser(link)
    expect(await revoked.openLink()).toBeNull()
    expect(await kept.openLink()).toBeNull()
    const live = await kept.connect()

    expect(server.revokeRuntimeAccess(revoked.deviceId)).toBe(true)
    expect(await revoked.signIn()).toBe('device_revoked')
    expect(await revoked.openLink()).toBe('unauthorized')
    await expect(live.session!.call('status.get')).resolves.toBeTruthy()
    expect(await kept.signIn()).toBeNull()
    expect(listedIds()).toEqual([link.deviceId, kept.deviceId])
    live.session!.close()

    // Its key lived only in that page, so after a restart nobody holds anything that works.
    await restart({ asInstalled: true })
    expect(await revoked.openLink()).toBe('unauthorized')
    expect(server.getBoundWebSocketHost()).toBe(LOOPBACK)
  })

  it('removes a shared link with the last browser that came in through it', async () => {
    const link = createLink()
    const session = sessionBrowser(link)
    const savedKey = savedKeyClient(link)
    expect(await savedKey.openLink()).toBeNull()
    expect(await session.openLink()).toBeNull()

    expect(server.revokeRuntimeAccess(session.deviceId)).toBe(true)
    expect(await session.openLink()).toBe('unauthorized')
    expect(await savedKey.signIn()).toBeNull()
    await restart()
    expect(await savedKey.signIn()).toBeNull()
    expect(await session.openLink()).toBe('unauthorized')
    expect(listedIds()).toEqual([link.deviceId, savedKey.deviceId])

    expect(server.revokeRuntimeAccess(savedKey.deviceId)).toBe(true)
    expect(await savedKey.signIn()).toBe('device_revoked')
    expect(listedIds()).toEqual([])
  })

  it('keeps a desktop that swapped the same link for its own token', async () => {
    const link = createLink()
    const browser = sessionBrowser(link)
    expect(await browser.openLink()).toBeNull()
    const desktop = await pairDesktop(link)

    expect(server.revokeRuntimeAccess(browser.deviceId)).toBe(true)
    expect(await browser.openLink()).toBe('unauthorized')
    expect(await desktop.signIn()).toBeNull()
    expect(listedIds()).toEqual([link.deviceId])
    await restart()
    expect(await desktop.signIn()).toBeNull()
  })

  it('keeps a desktop that has proposed its own token but not used it yet', async () => {
    const link = createLink()
    const browser = sessionBrowser(link)
    expect(await browser.openLink()).toBeNull()
    const { deviceToken } = decodePairingOffer(link.pairingUrl)
    const proposed = 'ab'.repeat(24)
    server.getDeviceRegistry()!.exchangePairingTicket(link.deviceId, deviceToken, proposed)
    expect(await signInWithToken(deviceToken)).toBeNull()

    expect(server.revokeRuntimeAccess(browser.deviceId)).toBe(true)
    expect(await browser.openLink()).toBe('unauthorized')
    await restart()
    expect(await browser.openLink()).toBe('unauthorized')
    expect(await signInWithToken(proposed)).toBeNull()
  })

  it.each(['session-only browser', 'saved-key browser', 'phone', 'desktop'] as const)(
    'listens on loopback at the next start once the only network device, a %s, is revoked',
    async (kind) => {
      const link = createLink(kind === 'phone' ? 'mobile' : 'runtime')
      let { deviceId } = link
      if (kind === 'desktop') {
        await pairDesktop(link)
      } else {
        const client = new KeyedClient(() => server, link, kind !== 'session-only browser')
        expect(await client.openLink()).toBeNull()
        expect(await client.signIn()).toBeNull()
        deviceId = client.deviceId
      }
      expect(opensPortAtNextStart()).toBe(true)

      expect(
        kind === 'phone'
          ? await server.revokeMobileDevice(deviceId)
          : server.revokeRuntimeAccess(deviceId)
      ).toBe(true)
      expect(listedIds()).toEqual([])
      await restart({ asInstalled: true })
      expect(server.getBoundWebSocketHost()).toBe(LOOPBACK)
      expect(new URL(server.getWebSocketEndpoint()!).hostname).toBe(LOOPBACK)
    }
  )
})
