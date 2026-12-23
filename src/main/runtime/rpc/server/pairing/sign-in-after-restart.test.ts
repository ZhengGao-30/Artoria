// Real sockets on loopback: who can sign in after the app restarts, before and after a revocation.
import '../../dispatch/testing/unused-default-rpc-methods.test-fixture'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import nacl from 'tweetnacl'
import WebSocket from 'ws'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeTreeSync } from '../../../../../shared/file-write/windows-transient-lock-removal'
import { REGISTER_DEVICE_KEY_METHOD } from '../../../../../shared/remote-runtime/pairing/device-key-capability'
import {
  encodeDeviceProofMessage,
  type DeviceProofPurpose
} from '../../../../../shared/remote-runtime/pairing/device-key-proof'
import { pairedRuntimeConnectionFromOffer } from '../../../../../shared/remote-runtime/pairing/paired-runtime-connection'
import { decodePairingOffer } from '../../../../../shared/remote-runtime/pairing/pairing'
import { exchangeRemotePairingTicket } from '../../../../../shared/remote-runtime/pairing/remote-pairing-ticket-exchange'
import { PAIRING_TICKET_EXCHANGE_RUNTIME_CAPABILITIES } from '../../../../../shared/remote-runtime/pairing/ticket-exchange-capability'
import { sendRemoteRuntimeRequestOnSocket } from '../../../../../shared/remote-runtime/requests/remote-runtime-request-socket'
import { SimulatedMobileE2EEV2Peer } from '../../../mobile-cloud-relay/testing/simulated-mobile-e2ee-v2-peer'
import { OrcaRuntimeService } from '../../../orca-runtime'
import { OrchestrationDb } from '../../../orchestration/db/orchestration-db'
import { PAIRING_METHODS } from '../../methods/pairing/pairing'
import { STATUS_METHODS } from '../../methods/host-management/status'
import { OrcaRuntimeRpcServer } from '../runtime-rpc'

type Session = { transcriptHashB64: string; call: (method: string, params: unknown) => unknown }
type Auth = (transcriptHashB64: string) => Record<string, unknown>
type PairedClient = { deviceId: string; signsIn: () => Promise<boolean> }

function sign(key: nacl.SignKeyPair, purpose: DeviceProofPurpose, transcriptHashB64: string) {
  const message = encodeDeviceProofMessage(purpose, Buffer.from(transcriptHashB64, 'base64'))
  return Buffer.from(nacl.sign.detached(message, key.secretKey)).toString('base64')
}

let userDataPath: string
let server: OrcaRuntimeRpcServer

async function launch(): Promise<void> {
  const runtime = new OrcaRuntimeService()
  // A database file would stay open and keep Windows from deleting the test's folder.
  runtime.setOrchestrationDb(new OrchestrationDb(':memory:'))
  server = new OrcaRuntimeRpcServer({
    runtime,
    methods: [...PAIRING_METHODS, ...STATUS_METHODS],
    userDataPath,
    enableWebSocket: true,
    wsPort: 0,
    // Devices paired by a network link would otherwise open this port on every interface.
    pinnedBindHost: '127.0.0.1'
  })
  await server.start()
}

async function restart(): Promise<void> {
  await server.stop()
  await launch()
}

/** Signs in and runs `onSignedIn` on that socket; null when the host refuses with `refusal`. */
async function signIn<T>(
  auth: Auth,
  refusal: 'unauthorized' | 'device_revoked',
  onSignedIn: (session: Session) => Promise<T>
): Promise<T | null> {
  const ws = new WebSocket(server.getWebSocketEndpoint()!)
  const inbox: string[] = []
  let wake = (): void => {}
  ws.on('message', (data) => {
    inbox.push(String(data))
    wake()
  })
  ws.on('close', () => wake())
  const next = async (): Promise<string | null> => {
    while (inbox.length === 0 && ws.readyState !== WebSocket.CLOSED) {
      await new Promise<void>((resolve) => (wake = resolve))
    }
    return inbox.shift() ?? null
  }
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  try {
    const peer = new SimulatedMobileE2EEV2Peer(
      nacl.box.keyPair(),
      Buffer.from(server.getE2EEPublicKey()!, 'base64'),
      null
    )
    ws.send(JSON.stringify(peer.hello))
    expect(peer.acceptReady(JSON.parse((await next())!))).toBe(true)
    const { transcriptHashB64 } = peer
    ws.send(
      peer.sealText(
        JSON.stringify({ type: 'e2ee_auth', v: 2, transcriptHashB64, ...auth(transcriptHashB64) })
      )
    )
    const verdict = JSON.parse(peer.openText((await next())!)!)
    if (verdict.type !== 'e2ee_authenticated') {
      expect(verdict).toMatchObject({ type: 'e2ee_error', error: { code: refusal } })
      return null
    }
    const call = async (method: string, params: unknown): Promise<unknown> => {
      ws.send(peer.sealText(JSON.stringify({ id: method, method, params })))
      const reply = JSON.parse(peer.openText((await next())!)!)
      expect(reply).toMatchObject({ id: method, ok: true })
      return reply.result
    }
    return await onSignedIn({ transcriptHashB64, call })
  } finally {
    ws.terminate()
  }
}

function createLink(scope: 'mobile' | 'runtime', reach: 'network' | 'this-computer') {
  const offer = server.createPairingOffer({ address: '127.0.0.1', scope, reach })
  if (!offer.available) {
    throw new Error(offer.reason)
  }
  return offer
}

/** A phone or browser: opens the link once, then signs in with a key only it holds. */
async function pairWithDeviceKey(link: {
  pairingUrl: string
  deviceId: string
}): Promise<PairedClient & { linkSignsIn: () => Promise<boolean> }> {
  const key = nacl.sign.keyPair()
  const { deviceToken } = decodePairingOffer(link.pairingUrl)
  const registered = await signIn(
    () => ({ deviceToken }),
    'unauthorized',
    async (session) =>
      session.call(REGISTER_DEVICE_KEY_METHOD, {
        devicePublicKeyB64: Buffer.from(key.publicKey).toString('base64'),
        deviceProofB64: sign(key, 'register', session.transcriptHashB64)
      })
  )
  expect(registered).toMatchObject({ deviceId: expect.any(String) })
  const { deviceId } = Object(registered)
  const accepted = async (auth: Auth, refusal: Parameters<typeof signIn>[1]): Promise<boolean> =>
    (await signIn(auth, refusal, async (session) => session.call('status.get', undefined))) !== null
  return {
    deviceId,
    // The host tells the holder of a removed key that it was revoked, and a spent token nothing more.
    signsIn: () =>
      accepted((hash) => ({ deviceId, deviceProofB64: sign(key, 'auth', hash) }), 'device_revoked'),
    linkSignsIn: () => accepted(() => ({ deviceToken }), 'unauthorized')
  }
}

/** Another desktop: swaps the link's token for its own, as adding a remote computer does. */
async function pairDesktop(link: { pairingUrl: string; deviceId: string }): Promise<PairedClient> {
  const saved = await exchangeRemotePairingTicket({
    pairingCode: link.pairingUrl,
    offer: decodePairingOffer(link.pairingUrl),
    hostCapabilities: PAIRING_TICKET_EXCHANGE_RUNTIME_CAPABILITIES
  })
  expect(saved).not.toBe(link.pairingUrl)
  return {
    deviceId: link.deviceId,
    signsIn: async () => {
      const connection = {
        ...pairedRuntimeConnectionFromOffer(decodePairingOffer(saved)),
        endpoint: server.getWebSocketEndpoint()!
      }
      return sendRemoteRuntimeRequestOnSocket(connection, 'status.get', undefined, 5_000).then(
        (response) => response.ok,
        (error: unknown) => {
          expect(error).toMatchObject({ code: 'unauthorized' })
          return false
        }
      )
    }
  }
}

describe('signing in after the app restarts', () => {
  beforeEach(async () => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-sign-in-after-restart-'))
    await launch()
  })

  afterEach(async () => {
    await server.stop()
    removeTreeSync(userDataPath)
  })

  async function pairAll() {
    const phoneLink = createLink('mobile', 'network')
    const desktopLink = createLink('runtime', 'network')
    // Made while the network link is still unused, as a public tunnel's link would be.
    const browserLink = createLink('runtime', 'this-computer')
    expect(browserLink.deviceId).not.toBe(desktopLink.deviceId)
    const phone = await pairWithDeviceKey(phoneLink)
    const desktop = await pairDesktop(desktopLink)
    const browser = await pairWithDeviceKey(browserLink)
    const whoSignsIn = async () => ({
      phone: await phone.signsIn(),
      desktop: await desktop.signsIn(),
      browser: await browser.signsIn()
    })
    return { phone, desktop, browser, whoSignsIn }
  }

  it('still admits a paired phone, a paired desktop and a browser', async () => {
    const { phone, browser, whoSignsIn } = await pairAll()
    const everyone = { phone: true, desktop: true, browser: true }
    expect(await whoSignsIn()).toEqual(everyone)

    await restart()
    expect(await whoSignsIn()).toEqual(everyone)
    // The links they opened are spent, so a copy of one admits nobody.
    expect(await phone.linkSignsIn()).toBe(false)
    expect(await browser.linkSignsIn()).toBe(false)
  })

  it.each(['phone', 'desktop', 'browser'] as const)(
    'refuses a revoked %s from then on and keeps admitting the others',
    async (kind) => {
      const paired = await pairAll()
      const others = { phone: true, desktop: true, browser: true, [kind]: false }
      await restart()
      expect(await paired.whoSignsIn()).toEqual({ phone: true, desktop: true, browser: true })

      const { deviceId } = paired[kind]
      expect(
        kind === 'phone'
          ? await server.revokeMobileDevice(deviceId)
          : server.revokeRuntimeAccess(deviceId)
      ).toBe(true)
      expect(await paired.whoSignsIn()).toEqual(others)

      await restart()
      expect(await paired.whoSignsIn()).toEqual(others)
      if (kind !== 'desktop') {
        expect(await paired[kind].linkSignsIn()).toBe(false)
      }
    }
  )
})
