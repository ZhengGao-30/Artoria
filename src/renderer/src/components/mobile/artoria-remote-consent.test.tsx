// @vitest-environment happy-dom

import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MobilePage from './MobilePage'
import { i18n, setRendererUiLanguage } from '@/i18n/i18n'
import {
  addressButton,
  installRemotePageApi,
  LAN_ADDRESS,
  openPage,
  remoteTab,
  RUNNING_TUNNEL,
  SECOND_LAN_ADDRESS,
  settle,
  shownLink,
  TAILSCALE_ADDRESS,
  webOffer
} from './artoria-remote-page.fixture'

vi.mock('@/store', () => ({
  useAppStore: (select: (state: unknown) => unknown) =>
    select({
      closeMobilePage: () => {},
      settings: { showMobileButton: true },
      updateSettings: async () => {}
    })
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }))

const CREATE_LINK = 'Open the port and create a link'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

describe('opening the port to the network', () => {
  it('asks for nothing when the page opens', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)

    expect(mobile.getWebPairingQR).not.toHaveBeenCalled()
  })

  it('waits for the button on the LAN tab, even with an address present', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)

    fireEvent.click(remoteTab(1))
    await settle()
    expect(addressButton(LAN_ADDRESS).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(addressButton(SECOND_LAN_ADDRESS))
    await settle()
    expect(mobile.getWebPairingQR).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))
    await settle()
    expect(mobile.getWebPairingQR.mock.calls).toEqual([
      [{ address: SECOND_LAN_ADDRESS, reach: 'network' }]
    ])
    expect(shownLink()).toContain('pairing=link-1')
  })

  it('waits for the button on the Tailscale tab, even with an address present', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)

    fireEvent.click(remoteTab(2))
    await settle()
    fireEvent.click(addressButton(TAILSCALE_ADDRESS))
    await settle()
    expect(mobile.getWebPairingQR).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))
    await settle()
    expect(mobile.getWebPairingQR.mock.calls).toEqual([
      [{ address: TAILSCALE_ADDRESS, reach: 'network' }]
    ])
  })

  it('waits for the button with a saved custom address, and after applying one', async () => {
    window.localStorage.setItem('artoria.remote.customAddress', 'https://saved.example.com')
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)

    fireEvent.click(remoteTab(2))
    await settle()
    expect(screen.getByText('The link will use https://saved.example.com')).toBeTruthy()

    const input = screen.getByDisplayValue('https://saved.example.com')
    fireEvent.change(input, { target: { value: 'https://new.example.com' } })
    fireEvent.submit(input.closest('form')!)
    await settle()
    expect(screen.getByText('The link will use https://new.example.com')).toBeTruthy()
    expect(mobile.getWebPairingQR).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))
    await settle()
    expect(mobile.getWebPairingQR.mock.calls).toEqual([
      [{ address: 'https://new.example.com', reach: 'network' }]
    ])
  })

  it('does not carry the consent over to another address, tab or an expired link', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)
    fireEvent.click(remoteTab(1))
    await settle()
    fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))
    await settle()
    expect(screen.queryByRole('button', { name: CREATE_LINK })).toBeNull()

    fireEvent.click(addressButton(SECOND_LAN_ADDRESS))
    await settle()
    expect(shownLink()).toBe('No link shown')
    fireEvent.click(remoteTab(2))
    await settle()
    fireEvent.click(remoteTab(1))
    await settle()
    expect(mobile.getWebPairingQR).toHaveBeenCalledTimes(1)

    mobile.getWebPairingQR.mockResolvedValueOnce(
      webOffer('expired-link', { expiresAt: Date.now() - 1 })
    )
    fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))
    await settle()
    expect(mobile.getWebPairingQR).toHaveBeenCalledTimes(2)
    expect(shownLink()).toBe('No link shown')
    expect(screen.getByRole('button', { name: CREATE_LINK })).toBeTruthy()
  })

  it('keeps a running tunnel off the network', async () => {
    const { mobile } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
    await openPage(<MobilePage />)

    expect(mobile.getWebPairingQR.mock.calls).toEqual([[{ usePublicTunnel: true }]])
    expect(shownLink()).toContain('pairing=link-1')
    expect(screen.queryByTestId('artoria-network-consent')).toBeNull()
  })

  it.each([
    ['en', ['all network interfaces', 'until you quit Artoria', 'full control'], CREATE_LINK],
    ['zh', ['所有网络接口', '直到你退出 Artoria 为止', '完全控制'], '开放端口并生成链接'],
    ['zh-Hant', ['所有網路介面', '直到你結束 Artoria 為止', '完全控制'], '開放連接埠並產生連結']
  ] as const)('says in %s what the button does, right beside it', async (language, facts, name) => {
    await setRendererUiLanguage(language)
    installRemotePageApi()
    await openPage(<MobilePage />)

    for (const tab of [1, 2] as const) {
      fireEvent.click(remoteTab(tab))
      const consent = screen.getByTestId('artoria-network-consent')
      expect(within(consent).getByRole('button', { name })).toBeTruthy()
      for (const fact of facts) {
        expect(consent.textContent).toContain(fact)
      }
    }
  })

  it('offers no button to press without an address', async () => {
    const { mobile } = installRemotePageApi()
    mobile.listNetworkInterfaces.mockResolvedValue({ interfaces: [] })
    await openPage(<MobilePage />)

    for (const tab of [1, 2] as const) {
      fireEvent.click(remoteTab(tab))
      expect(screen.getByRole<HTMLButtonElement>('button', { name: CREATE_LINK }).disabled).toBe(
        true
      )
    }
  })
})
