// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MobilePageContent } from './MobilePageContent'
import { formatExpiryCountdown, isTailscaleOrTunnelInterface } from './use-artoria-remote-hub'
import { mergeAuthorizedRemoteDevices } from './use-artoria-remote-status'

afterEach(() => {
  cleanup()
})

describe('Artoria Remote Hub helpers', () => {
  it('detects Tailscale CGNAT (100.64.0.0/10) and tunnel interfaces', () => {
    expect(isTailscaleOrTunnelInterface({ name: 'Tailscale', address: '100.88.12.34' })).toBe(true)
    expect(isTailscaleOrTunnelInterface({ name: 'eth0', address: '100.64.0.5' })).toBe(true)
    expect(isTailscaleOrTunnelInterface({ name: 'utun4', address: '10.8.0.2', tunnel: true })).toBe(
      true
    )
    expect(isTailscaleOrTunnelInterface({ name: 'Wi-Fi', address: '192.168.1.42' })).toBe(false)
  })

  it('formats expiry countdown as mm:ss', () => {
    expect(formatExpiryCountdown(null)).toBeNull()
    expect(formatExpiryCountdown(299)).toBe('04:59')
    expect(formatExpiryCountdown(5)).toBe('00:05')
  })

  it('merges runtime access grants and mobile paired devices without duplicates', () => {
    const merged = mergeAuthorizedRemoteDevices({
      grants: [
        {
          deviceId: 'dev-1',
          name: 'iPhone 16 Pro · Safari',
          createdAt: 1000,
          lastSeenAt: 5000
        },
        {
          deviceId: 'dev-shared',
          name: 'iPad Pro',
          createdAt: 2000,
          lastSeenAt: 3000
        }
      ],
      mobileDevices: [
        {
          deviceId: 'dev-shared',
          name: 'iPad Pro',
          pairedAt: 1500,
          lastSeenAt: 8000
        }
      ]
    })

    expect(merged).toHaveLength(2)
    expect(merged[0]?.deviceId).toBe('dev-shared')
    expect(merged[0]?.kind).toBe('both')
    expect(merged[0]?.lastSeenAt).toBe(8000)
    expect(merged[1]?.deviceId).toBe('dev-1')
    expect(merged[1]?.kind).toBe('web')
  })
})

describe('MobilePageContent (Artoria 星穹远程连线中心)', () => {
  it('renders Style 1 remote hub with 3 connection modes, QR portal, and zero Orca copy', () => {
    const onSelectTab = vi.fn()
    const onCopyWebUrl = vi.fn()
    const onCopyPairingCode = vi.fn()
    const onApplyCustomAddress = vi.fn()

    const baseProps = {
      closeMobilePage: vi.fn(),
      showMobileButton: true,
      toggleMobileSidebarButton: vi.fn(),
      activeTab: 'tunnel' as const,
      onSelectTab,
      tunnelStatus: {
        state: 'running' as const,
        publicUrl: 'https://artoria-star.trycloudflare.com',
        localTargetUrl: 'http://127.0.0.1:7420',
        binarySource: 'managed' as const,
        downloadProgressPercent: null,
        errorMessage: null,
        startedAt: 1000
      },
      tunnelActionBusy: false,
      onStartTunnel: vi.fn(),
      onStopTunnel: vi.fn(),
      lanInterfaces: [{ name: 'Wi-Fi', address: '192.168.31.24', hasDefaultRoute: true }],
      tailscaleInterfaces: [{ name: 'Tailscale', address: '100.90.10.2', tunnel: true }],
      refreshingInterfaces: false,
      onRefreshInterfaces: vi.fn(),
      selectedLanIp: '192.168.31.24',
      onSelectLanIp: vi.fn(),
      selectedTailscaleTarget: '100.90.10.2',
      onSelectTailscaleInterface: vi.fn(),
      customAddressDraft: 'https://artoria.example.com',
      onCustomAddressDraftChange: vi.fn(),
      onApplyCustomAddress,
      offer: {
        qrDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        qrSize: 180,
        webClientUrl: 'https://artoria-star.trycloudflare.com/web-index.html#pairing=abc',
        pairingUrl: 'artoria://pair?code=abc',
        artoriaPairingUrl: 'artoria://pair?code=abc',
        endpoint: 'wss://artoria-star.trycloudflare.com',
        deviceId: 'dev-qr-1',
        expiresAt: Date.now() + 240_000
      },
      offerUse: 'unused' as const,
      onCreateNetworkLink: vi.fn(),
      qrLoading: false,
      qrErrorMessage: null,
      remainingSeconds: 240,
      onRegenerateQr: vi.fn(),
      onCopyWebUrl,
      onCopyPairingCode
    }

    const { container, rerender } = render(<MobilePageContent {...baseProps} />)

    expect(screen.getByTestId('public-tunnel-url-badge').textContent).toContain(
      'https://artoria-star.trycloudflare.com'
    )
    expect(screen.getByTestId('artoria-remote-web-url').textContent).toContain(
      'https://artoria-star.trycloudflare.com/web-index.html#pairing=abc'
    )
    expect(container.textContent).not.toContain('Orca')
    expect(container.textContent).not.toContain('App Store')
    expect(container.textContent).not.toContain('APK')

    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(3)
    fireEvent.click(tabs[2]!)
    expect(onSelectTab).toHaveBeenCalledWith('tailscale')

    rerender(<MobilePageContent {...baseProps} activeTab="tailscale" />)
    const input = screen.getByDisplayValue('https://artoria.example.com')
    fireEvent.submit(input.closest('form')!)
    expect(onApplyCustomAddress).toHaveBeenCalledTimes(1)
  })
})
