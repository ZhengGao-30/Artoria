// A device list saved by the version before links were revoked with their browser.
import '../../dispatch/testing/unused-default-rpc-methods.test-fixture'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import nacl from 'tweetnacl'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeTreeSync } from '../../../../../shared/file-write/windows-transient-lock-removal'
import { OrcaRuntimeService } from '../../../orca-runtime'
import { OrchestrationDb } from '../../../orchestration/db/orchestration-db'
import { STATUS_METHODS } from '../../methods/host-management/status'
import { PAIRING_METHODS } from '../../methods/pairing/pairing'
import { OrcaRuntimeRpcServer } from '../runtime-rpc'
import { hashPairingToken } from './device-token-hash'
import { DEVICE_REGISTRY_FILENAME } from './mobile-pairing-files'
import { connectToHost } from './paired-client.test-fixture'

const PAIRED_AT = 1_780_000_000_000
const SEEN_AT = PAIRED_AT + 60_000
const OLD_PHONE_TOKEN = '1a'.repeat(24)
const DESKTOP_TOKEN = '2b'.repeat(24)
const SESSION_LINK_TOKEN = '3c'.repeat(24)
const SHARED_LINK_TOKEN = '4d'.repeat(24)
const browserKey = nacl.sign.keyPair()
const phoneKey = nacl.sign.keyPair()

const network = {
  pairedAt: PAIRED_AT,
  lastSeenAt: SEEN_AT,
  mobilePairingConnectionMode: 'automatic',
  pairingReach: 'network'
}

function spentLink(deviceId: string, scope: 'mobile' | 'runtime') {
  return {
    ...network,
    deviceId,
    name: 'Link',
    scope,
    tokenHash: hashPairingToken(`nobody holds this token of ${deviceId}`),
    ticketFirstSeenAt: PAIRED_AT,
    bearerRetired: true,
    callerFingerprint: hashPairingToken(deviceId),
    credentialRevision: 1
  }
}

function savedKeyDevice(
  deviceId: string,
  forkedFrom: string,
  scope: 'mobile' | 'runtime',
  key: nacl.SignKeyPair
) {
  return {
    ...network,
    deviceId,
    name: 'Saved key',
    scope,
    credentialKind: 'device-key',
    devicePublicKeyB64: Buffer.from(key.publicKey).toString('base64'),
    forkedFrom,
    callerFingerprint: hashPairingToken(forkedFrom)
  }
}

const SAVED_ROWS = [
  spentLink('phone-link', 'mobile'),
  savedKeyDevice('phone', 'phone-link', 'mobile', phoneKey),
  spentLink('browser-link', 'runtime'),
  savedKeyDevice('browser', 'browser-link', 'runtime', browserKey),
  {
    ...network,
    deviceId: 'desktop',
    name: 'Desktop',
    scope: 'runtime',
    tokenHash: hashPairingToken(DESKTOP_TOKEN),
    ticketFirstSeenAt: PAIRED_AT,
    callerFingerprint: hashPairingToken('the token of its link'),
    credentialRevision: 1
  },
  {
    ...network,
    deviceId: 'session-link',
    name: 'Session-only browser',
    scope: 'runtime',
    tokenHash: hashPairingToken(SESSION_LINK_TOKEN),
    ticket: true,
    ticketFirstSeenAt: PAIRED_AT,
    servesSessionBrowsers: true
  }
]

let userDataPath: string
let registryPath: string
let server: OrcaRuntimeRpcServer

async function launch(options: { asInstalled?: boolean } = {}): Promise<void> {
  const runtime = new OrcaRuntimeService()
  runtime.setOrchestrationDb(new OrchestrationDb(':memory:'))
  server = new OrcaRuntimeRpcServer({
    runtime,
    methods: [...PAIRING_METHODS, ...STATUS_METHODS],
    userDataPath,
    enableWebSocket: true,
    wsPort: 0,
    ...(options.asInstalled ? {} : { pinnedBindHost: '127.0.0.1' })
  })
  await server.start()
}

async function refusalOf(credential: Parameters<typeof connectToHost>[1]): Promise<string | null> {
  const { refusal, session } = await connectToHost(server, credential)
  await session?.call('status.get')
  session?.close()
  return refusal
}

describe('a device list saved before this version', () => {
  beforeEach(() => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-older-registry-'))
    registryPath = join(userDataPath, DEVICE_REGISTRY_FILENAME)
  })

  afterEach(async () => {
    await server.stop()
    removeTreeSync(userDataPath)
  })

  it('still admits every device in it, and is not rewritten at the start', async () => {
    const saved = JSON.stringify(SAVED_ROWS, null, 2)
    writeFileSync(registryPath, saved)
    await launch()
    expect(readFileSync(registryPath, 'utf-8')).toBe(saved)

    const everyone = async () => ({
      phone: await refusalOf({ deviceId: 'phone', key: phoneKey }),
      browser: await refusalOf({ deviceId: 'browser', key: browserKey }),
      desktop: await refusalOf({ deviceToken: DESKTOP_TOKEN }),
      sessionLink: await refusalOf({ deviceToken: SESSION_LINK_TOKEN })
    })
    const admitted = { phone: null, browser: null, desktop: null, sessionLink: null }
    expect(await everyone()).toEqual(admitted)
    await server.stop()
    await launch()
    expect(await everyone()).toEqual(admitted)
  })

  it('still admits devices from before tokens were hashed and links were single-use', async () => {
    writeFileSync(
      registryPath,
      JSON.stringify([
        {
          deviceId: 'old-phone',
          name: 'Old phone',
          token: OLD_PHONE_TOKEN,
          pairedAt: PAIRED_AT,
          lastSeenAt: SEEN_AT
        },
        {
          deviceId: 'shared-link',
          name: 'Older desktop',
          token: SHARED_LINK_TOKEN,
          scope: 'runtime',
          pairedAt: PAIRED_AT,
          lastSeenAt: SEEN_AT
        },
        savedKeyDevice('browser', 'shared-link', 'runtime', browserKey)
      ])
    )
    for (let start = 1; start <= 2; start++) {
      await launch()
      expect(await refusalOf({ deviceToken: OLD_PHONE_TOKEN })).toBeNull()
      expect(await refusalOf({ deviceToken: SHARED_LINK_TOKEN })).toBeNull()
      expect(await refusalOf({ deviceId: 'browser', key: browserKey })).toBeNull()
      if (start === 1) {
        await server.stop()
      }
    }
  })

  it('does not open the port for a spent link whose browser was revoked before', async () => {
    writeFileSync(registryPath, JSON.stringify([spentLink('browser-link', 'runtime')]))
    await launch({ asInstalled: true })
    expect(server.getBoundWebSocketHost()).toBe('127.0.0.1')
    expect(server.getDeviceRegistry()!.listDevices()).toHaveLength(1)
  })
})
