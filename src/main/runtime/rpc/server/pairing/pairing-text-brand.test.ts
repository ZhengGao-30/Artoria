import { describe, expect, it, vi } from 'vitest'
import {
  DEVICE_REGISTRY_UNAVAILABLE_GUIDANCE,
  E2EE_KEY_UNAVAILABLE_GUIDANCE
} from '../runtime-rpc-pairing-types'
import { repairWindowsMobileFirewall } from './network/windows-mobile-firewall'
import { requestMobilePairingOffer, type PairingOfferServer } from './pairing-offer-requests'

// Unit tests run with the upstream name (vitest-upstream-brand-copy.ts); this one checks the real one.
vi.mock('../../../../../shared/brand/brand-config', (importOriginal) => importOriginal())

describe('pairing text that is not translated', () => {
  it('names Artoria when a pairing cannot be saved or reached', async () => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a local-only offer is refused right after this one method is asked.
    const loopbackOnly = {
      getNetworkExposureBindHost: () => '127.0.0.1'
    } as unknown as PairingOfferServer
    const refused = await requestMobilePairingOffer(loopbackOnly, { connectionMode: 'local-only' })

    for (const text of [
      DEVICE_REGISTRY_UNAVAILABLE_GUIDANCE,
      E2EE_KEY_UNAVAILABLE_GUIDANCE,
      refused.available ? '' : refused.guidance
    ]) {
      expect(text).toContain('Artoria')
      expect(text).not.toMatch(/\bOrca\b/)
    }
  })

  it('names Artoria in the Windows Firewall rule, and still finds the rule it made before', async () => {
    let elevated = ''
    await repairWindowsMobileFirewall(7420, {
      platform: 'win32',
      isPackaged: true,
      executablePath: 'C:\\Artoria\\Artoria.exe',
      runPowerShell: async (script) => {
        elevated = (script.match(/[A-Za-z0-9+/=]{200,}/g) ?? [])
          .map((encoded) => Buffer.from(encoded, 'base64').toString('utf16le'))
          .join('\n')
        return JSON.stringify({ launched: true, exitCode: 0 })
      }
    })

    expect(elevated).toContain('-DisplayName')
    expect(elevated).toContain('Artoria Mobile Pairing')
    expect(elevated).toContain('this Artoria desktop')
    expect(elevated.replaceAll('Orca.MobilePairing', '')).not.toMatch(/\bOrca\b/)
    expect(elevated).toContain('Orca.MobilePairing')
  })
})
