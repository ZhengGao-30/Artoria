// A link that cannot be made must not leave the port open for it.
import { mkdirSync, mkdtempSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { removeTreeSync } from '../../../../../shared/file-write/windows-transient-lock-removal'
import { OrcaRuntimeService } from '../../../orca-runtime'
import { OrchestrationDb } from '../../../orchestration/db/orchestration-db'
import { OrcaRuntimeRpcServer } from '../runtime-rpc'
import { DEVICE_REGISTRY_FILENAME } from './mobile-pairing-files'
import { requestMobilePairingOffer, requestRuntimePairingOffer } from './pairing-offer-requests'

const LAN_ADDRESS = '192.168.40.12'

let userDataPath: string
let registryPath: string
let server: OrcaRuntimeRpcServer
// The real one would listen on every interface of the computer running this test.
const widen = vi.fn(async () => {})

async function launch(): Promise<void> {
  const runtime = new OrcaRuntimeService()
  runtime.setOrchestrationDb(new OrchestrationDb(':memory:'))
  server = new OrcaRuntimeRpcServer({ runtime, userDataPath, enableWebSocket: true, wsPort: 0 })
  await server.start()
  server.ensureNetworkExposure = widen
}

const requests = {
  browser: (address: string) => requestRuntimePairingOffer(server, { address, reach: 'network' }),
  phone: (address: string) =>
    requestMobilePairingOffer(server, { address, connectionMode: 'local-only' })
}

describe.each(['browser', 'phone'] as const)('a %s link that cannot be made', (kind) => {
  beforeEach(() => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-port-refusal-'))
    registryPath = join(userDataPath, DEVICE_REGISTRY_FILENAME)
    widen.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(async () => {
    await server.stop()
    vi.restoreAllMocks()
    removeTreeSync(userDataPath)
  })

  it.each(['0.0.0.0', '192.168.40.12:0', 'two words', 'http://'])(
    'is refused for the address %j before the port is opened',
    async (address) => {
      await launch()
      expect(await requests[kind](address)).toMatchObject({
        available: false,
        reason: 'invalid_advertised_endpoint'
      })
      expect(widen).not.toHaveBeenCalled()
      expect(server.getDeviceRegistry()!.listDevices()).toEqual([])
    }
  )

  it.each(['since the start', 'since later'])(
    'is refused before the port is opened when the device list cannot be saved %s',
    async (since) => {
      // A folder in the place of the file can be neither read nor replaced.
      if (since === 'since the start') {
        mkdirSync(registryPath)
        await launch()
      } else {
        await launch()
        mkdirSync(registryPath)
      }
      expect(await requests[kind](LAN_ADDRESS)).toMatchObject({
        available: false,
        reason: 'device_registry_unavailable'
      })
      expect(widen).not.toHaveBeenCalled()
      rmdirSync(registryPath)
    }
  )

  it('is made after the port was opened when nothing stands in the way', async () => {
    await launch()
    widen.mockImplementationOnce(async () => {
      expect(server.getDeviceRegistry()!.listDevices()).toEqual([])
    })
    expect(await requests[kind](LAN_ADDRESS)).toMatchObject({ available: true })
    expect(widen).toHaveBeenCalledOnce()
  })
})
