import { describe, expect, it } from 'vitest'
import {
  decideWebPairingStartup,
  parseWebPairingInput,
  readPairingInputFromLocation,
  type WebPairingOffer
} from './web-pairing'
import { PAIRING_INPUT_MAX_CHARACTERS } from '../../../../shared/remote-runtime/pairing/mobile-pairing-protocol-limits'

describe('web pairing input', () => {
  const offer: WebPairingOffer = {
    v: 2,
    endpoint: 'ws://127.0.0.1:6768',
    deviceToken: 'token',
    publicKeyB64: 'public-key'
  }

  function encodeOffer(overrides: Record<string, unknown> = {}) {
    return Buffer.from(JSON.stringify({ ...offer, ...overrides }), 'utf-8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  }

  it('rejects oversized raw codes, URLs, and location queries before parsing', () => {
    const code = encodeOffer()
    const oversizedRawCode = `${code}${' '.repeat(PAIRING_INPUT_MAX_CHARACTERS)}`
    const oversizedQuery = `?pairing=${code}&ignored=${'A'.repeat(PAIRING_INPUT_MAX_CHARACTERS)}`
    const location = { search: oversizedQuery, hash: '' }

    expect(parseWebPairingInput(oversizedRawCode)).toBeNull()
    expect(
      parseWebPairingInput(`orca://pair${oversizedQuery.replace('pairing=', 'code=')}`)
    ).toBeNull()
    expect(readPairingInputFromLocation(location)).toBeNull()
  })

  it('rejects orca and artoria URLs outside the exact pairing route', () => {
    expect(parseWebPairingInput(`orca://pairing?code=${encodeOffer()}`)).toBeNull()
    expect(parseWebPairingInput(`orca://pair-extra?code=${encodeOffer()}`)).toBeNull()
    expect(parseWebPairingInput(`artoria://pairing?code=${encodeOffer()}`)).toBeNull()
    expect(parseWebPairingInput(`artoria://pair-extra?code=${encodeOffer()}`)).toBeNull()
    expect(parseWebPairingInput(`artoria://pair/extra?code=${encodeOffer()}`)).toBeNull()
  })

  it('parses artoria://pair?code=... and orca://pair?code=... deep links seamlessly', () => {
    const code = encodeOffer({
      endpoint: 'https://starlight-crown.trycloudflare.com',
      scope: 'runtime'
    })
    const expected: WebPairingOffer = {
      ...offer,
      endpoint: 'wss://starlight-crown.trycloudflare.com',
      scope: 'runtime'
    }

    expect(parseWebPairingInput(`artoria://pair?code=${code}`)).toEqual(expected)
    expect(parseWebPairingInput(`ARTORIA://pair?code=${code}`)).toEqual(expected)
    expect(parseWebPairingInput(`artoria://pair#${code}`)).toEqual(expected)
    expect(parseWebPairingInput(`orca://pair?code=${code}`)).toEqual(expected)
  })

  it('reads #artoria://pair... and #pairing=... fragments from window location', () => {
    const code = encodeOffer({
      endpoint: 'https://celestial-link.trycloudflare.com',
      scope: 'runtime'
    })
    const artoriaUrl = `artoria://pair?code=${code}`

    const fromRawHash = readPairingInputFromLocation({
      search: '',
      hash: `#${artoriaUrl}`
    })
    expect(fromRawHash).toBe(artoriaUrl)
    expect(parseWebPairingInput(fromRawHash!)).toMatchObject({
      endpoint: 'wss://celestial-link.trycloudflare.com',
      scope: 'runtime'
    })

    const fromPairingHash = readPairingInputFromLocation({
      search: '',
      hash: `#pairing=${encodeURIComponent(artoriaUrl)}`
    })
    expect(fromPairingHash).toBe(artoriaUrl)
    expect(parseWebPairingInput(fromPairingHash!)).toMatchObject({
      endpoint: 'wss://celestial-link.trycloudflare.com',
      scope: 'runtime'
    })
  })

  it('parses full pasted https://*.trycloudflare.com/web-index.html#pairing=... URLs', () => {
    const tunnelOrigin = 'https://astral-bridge-77.trycloudflare.com'
    const code = encodeOffer({
      endpoint: tunnelOrigin,
      scope: 'runtime',
      deviceToken: 'tunnel-token'
    })

    const pastedWithArtoriaScheme = `${tunnelOrigin}/web-index.html#pairing=${encodeURIComponent(`artoria://pair?code=${code}`)}`
    const pastedWithOrcaScheme = `${tunnelOrigin}/web-index.html#pairing=${encodeURIComponent(`orca://pair?code=${code}`)}`
    const pastedWithRawCode = `${tunnelOrigin}/web-index.html#pairing=${code}`

    for (const candidate of [pastedWithArtoriaScheme, pastedWithOrcaScheme, pastedWithRawCode]) {
      expect(parseWebPairingInput(candidate)).toEqual({
        v: 2,
        endpoint: 'wss://astral-bridge-77.trycloudflare.com',
        deviceToken: 'tunnel-token',
        publicKeyB64: 'public-key',
        scope: 'runtime'
      })
    }

    expect(parseWebPairingInput(`${tunnelOrigin}/web-index.html`)).toBeNull()
  })

  it('auto-saves a runtime link only when it targets the saved server', () => {
    const storedEnvironment = {
      id: 'web-1',
      name: 'Home',
      endpoints: [{ endpoint: offer.endpoint, publicKeyB64: offer.publicKeyB64 }]
    }
    const samePairing = encodeOffer({ scope: 'runtime', deviceToken: 'fresh-token' })
    const otherPairing = encodeOffer({ scope: 'runtime', endpoint: 'wss://attacker.example' })

    expect(
      decideWebPairingStartup({ initialPairingInput: samePairing, storedEnvironment })
    ).toMatchObject({ kind: 'auto-save-runtime-offer' })
    expect(
      decideWebPairingStartup({ initialPairingInput: otherPairing, storedEnvironment })
    ).toEqual({ kind: 'confirm-replace-saved-server', initialPairingInput: otherPairing })
    expect(
      decideWebPairingStartup({ initialPairingInput: otherPairing, storedEnvironment: null })
    ).toMatchObject({ kind: 'auto-save-runtime-offer' })
  })
})
