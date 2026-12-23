// A client as the host sees it, over a real socket: it opens a link, then signs in with its own key.
import nacl from 'tweetnacl'
import WebSocket from 'ws'
import { REGISTER_DEVICE_KEY_METHOD } from '../../../../../shared/remote-runtime/pairing/device-key-capability'
import {
  encodeDeviceProofMessage,
  type DeviceProofPurpose
} from '../../../../../shared/remote-runtime/pairing/device-key-proof'
import { decodePairingOffer } from '../../../../../shared/remote-runtime/pairing/pairing'
import { SimulatedMobileE2EEV2Peer } from '../../../mobile-cloud-relay/testing/simulated-mobile-e2ee-v2-peer'
import type { OrcaRuntimeRpcServer } from '../runtime-rpc'

type Credential = { deviceToken: string } | { deviceId: string; key: nacl.SignKeyPair }

export type HostSession = {
  transcriptHashB64: string
  call: (method: string, params?: unknown) => Promise<unknown>
  close: () => void
}

/** `refusal` is the code the host answered with, null once signed in. */
export type SignInAnswer =
  | { refusal: string; session: null }
  | { refusal: null; session: HostSession }

function sign(key: nacl.SignKeyPair, purpose: DeviceProofPurpose, transcriptHashB64: string) {
  const message = encodeDeviceProofMessage(purpose, Buffer.from(transcriptHashB64, 'base64'))
  return Buffer.from(nacl.sign.detached(message, key.secretKey)).toString('base64')
}

export async function connectToHost(
  server: OrcaRuntimeRpcServer,
  credential: Credential,
  headers: Record<string, string> = {}
): Promise<SignInAnswer> {
  const ws = new WebSocket(server.getWebSocketEndpoint()!, { headers })
  const inbox: string[] = []
  let wake = (): void => {}
  ws.on('message', (data) => {
    inbox.push(String(data))
    wake()
  })
  ws.on('close', () => wake())
  const next = async (): Promise<string> => {
    while (inbox.length === 0) {
      if (ws.readyState === WebSocket.CLOSED) {
        throw new Error('The host closed the connection.')
      }
      await new Promise<void>((resolve) => (wake = resolve))
    }
    return inbox.shift()!
  }
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  const peer = new SimulatedMobileE2EEV2Peer(
    nacl.box.keyPair(),
    Buffer.from(server.getE2EEPublicKey()!, 'base64'),
    null
  )
  ws.send(JSON.stringify(peer.hello))
  if (!peer.acceptReady(JSON.parse(await next()))) {
    throw new Error('The host answered with an unusable handshake.')
  }
  const { transcriptHashB64 } = peer
  const auth =
    'key' in credential
      ? {
          deviceId: credential.deviceId,
          deviceProofB64: sign(credential.key, 'auth', transcriptHashB64)
        }
      : credential
  ws.send(peer.sealText(JSON.stringify({ type: 'e2ee_auth', v: 2, transcriptHashB64, ...auth })))
  const verdict = JSON.parse(peer.openText(await next())!)
  if (verdict.type !== 'e2ee_authenticated') {
    ws.terminate()
    return { refusal: String(verdict.error?.code), session: null }
  }
  return {
    refusal: null,
    session: {
      transcriptHashB64,
      call: async (method, params) => {
        ws.send(peer.sealText(JSON.stringify({ id: method, method, params })))
        const reply = JSON.parse(peer.openText(await next())!)
        if (!reply.ok) {
          throw new Error(reply.error?.code)
        }
        return reply.result
      },
      close: () => ws.terminate()
    }
  }
}

export class KeyedClient {
  deviceId = ''
  private key = nacl.sign.keyPair()
  private readonly deviceToken: string

  /** `keepsKey` is false for a browser on a plain-http page, which has a new key on every load. */
  constructor(
    private readonly host: () => OrcaRuntimeRpcServer,
    link: { pairingUrl: string },
    private readonly keepsKey: boolean
  ) {
    this.deviceToken = decodePairingOffer(link.pairingUrl).deviceToken
  }

  /** Opens the link as a page load does. Answers with the host's refusal, null when it got in. */
  async openLink(): Promise<string | null> {
    const { refusal, session } = await connectToHost(this.host(), {
      deviceToken: this.deviceToken
    })
    if (session) {
      this.key = nacl.sign.keyPair()
      const registered = await session.call(REGISTER_DEVICE_KEY_METHOD, {
        devicePublicKeyB64: Buffer.from(this.key.publicKey).toString('base64'),
        deviceProofB64: sign(this.key, 'register', session.transcriptHashB64),
        ...(this.keepsKey ? {} : { ephemeral: true })
      })
      this.deviceId = String(Object(registered).deviceId)
      session.close()
    }
    return refusal
  }

  connect(): Promise<SignInAnswer> {
    return connectToHost(this.host(), { deviceId: this.deviceId, key: this.key })
  }

  /** Signs in with its own key and makes one call. */
  async signIn(): Promise<string | null> {
    const { refusal, session } = await this.connect()
    await session?.call('status.get')
    session?.close()
    return refusal
  }
}
