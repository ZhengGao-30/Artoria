import { describe, expect, it } from 'vitest'
import { pairingNoticeSource } from './pairing-notice-source'

const TUNNEL_URL = 'https://quiet-crown-gate.trycloudflare.com'
const RUNNING = { state: 'running' as const, publicUrl: TUNNEL_URL }
const IDLE = { state: 'idle' as const, publicUrl: null }

const direct = (
  sourceClass: 'loopback' | 'private' | 'tailnet' | 'public',
  request: { hasCloudflareHeader?: boolean; upgradeOrigin?: string } = {}
) => ({ transport: 'direct' as const, sourceClass, ...request })

describe('where the pairing notice says a device connected from', () => {
  it.each([
    ['the header Cloudflare adds', { hasCloudflareHeader: true }],
    ['the tunnel address as origin', { upgradeOrigin: TUNNEL_URL }]
  ])('knows a tunnel visitor by %s', (_sign, request) => {
    expect(pairingNoticeSource(direct('loopback', request), RUNNING)).toBe('public-tunnel')
  })

  it.each([
    ['is running', RUNNING],
    ['is being closed', { ...RUNNING, state: 'stopping' as const }]
  ])('never calls an unmarked loopback connection local while the tunnel %s', (_case, tunnel) => {
    expect(pairingNoticeSource(direct('loopback'), tunnel)).toBe('loopback-or-tunnel')
    expect(
      pairingNoticeSource(direct('loopback', { upgradeOrigin: 'http://127.0.0.1:6768' }), tunnel)
    ).toBe('loopback-or-tunnel')
  })

  it.each([
    ['there is no tunnel', IDLE],
    ['this host has none to start', null]
  ])('calls a loopback connection local when %s', (_case, tunnel) => {
    expect(pairingNoticeSource(direct('loopback'), tunnel)).toBe('loopback')
  })

  it.each(['private', 'tailnet', 'public'] as const)(
    'keeps %s for a device that only sends the header',
    (sourceClass) => {
      const request = { hasCloudflareHeader: true, upgradeOrigin: TUNNEL_URL }
      expect(pairingNoticeSource(direct(sourceClass, request), RUNNING)).toBe(sourceClass)
    }
  )

  it('keeps Relay connections and unknown addresses as they were', () => {
    expect(pairingNoticeSource({ transport: 'direct' }, RUNNING)).toBe('private')
    const relay = {
      transport: 'relay' as const,
      relayHostId: 'host',
      relayDeviceId: 'phone',
      basisConnId: 'connection',
      credentialKind: 'resume' as const
    }
    expect(pairingNoticeSource(relay, RUNNING)).toBe('relay')
  })
})
