// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MobilePage from './MobilePage'
import {
  grant,
  installRemotePageApi,
  LAN_ADDRESS,
  openPage,
  remoteTab,
  RUNNING_TUNNEL,
  settle,
  shownLink,
  shownLinkUse,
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

const linkCard = (): Element =>
  screen.getByTestId('artoria-remote-web-url').closest('.art-remote-link-card')!
const button = (name: string): HTMLButtonElement =>
  screen.getByRole<HTMLButtonElement>('button', { name })

async function createLink(tab: 1 | 2, webClientUrl: string): Promise<void> {
  const { grants, mobile } = installRemotePageApi()
  grants.push(grant('link-1', null))
  mobile.getWebPairingQR.mockResolvedValue({ ...webOffer('link-1'), webClientUrl })
  await openPage(<MobilePage />)
  fireEvent.click(remoteTab(tab))
  await settle()
  fireEvent.click(button('Open the port and create a link'))
  await settle()
  expect(shownLink()).toBe(webClientUrl)
}

function expectWarning(): void {
  expect(linkCard().textContent).toContain('Use the link only on a network you trust')
  expect(linkCard().textContent).toContain('use the public tunnel, which is https')
  expect(linkCard().textContent).not.toMatch(/E2EE|end-to-end/i)
  expect(linkCard().querySelector('.lucide-lock')).toBeNull()
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('what the link card says about safety', () => {
  it.each([
    ['a local network address', 1, `http://${LAN_ADDRESS}:6768/web-index.html#pairing=a`],
    ['a custom http address', 2, 'http://artoria.example.com/web-index.html#pairing=a'],
    ['a public address', 2, 'http://203.0.113.9:6768/web-index.html#pairing=a'],
    // The host decides, not what an address merely contains.
    ['a look-alike name', 2, 'http://host.ts.net.example.com/web-index.html#pairing=a']
  ] as const)('warns instead of showing a lock for %s', async (_case, tab, url) => {
    await createLink(tab, url)
    expectWarning()
  })

  it('warns before a local network link exists', async () => {
    installRemotePageApi()
    await openPage(<MobilePage />)
    fireEvent.click(remoteTab(1))
    await settle()
    expect(shownLink()).toBe('No link shown')
    expectWarning()
  })

  it.each([
    ['a Tailscale address', `http://${TAILSCALE_ADDRESS}:6768/web-index.html#pairing=a`],
    ['a Tailscale name', 'http://desk.tail1234.ts.net:6768/web-index.html#pairing=a'],
    ['an https address', 'https://artoria.example.com/web-index.html#pairing=a']
  ])('keeps the lock for %s', async (_case, url) => {
    await createLink(2, url)
    expect(linkCard().textContent).toContain('X25519 end-to-end encryption')
    expect(linkCard().textContent).not.toContain('a network you trust')
    expect(linkCard().querySelectorAll('.lucide-lock')).toHaveLength(2)
  })
})

describe('a link that a browser used up', () => {
  const usedUp = (deviceId: string) => ({
    ...grant(deviceId, 5000, 'Phone'),
    linkUsedUp: true as const
  })

  it('is no longer shown on the tunnel tab, and Refresh makes the next one', async () => {
    const { grants, mobile } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
    await openPage(<MobilePage />)
    expect(shownLink()).toContain('pairing=link-1')
    expect(screen.getByRole('img', { name: 'Artoria Remote pairing QR code' })).toBeTruthy()

    grants.splice(0, grants.length, usedUp('link-1'))
    fireEvent.focus(window)
    await settle()

    expect(shownLinkUse()).toBe('Already used. Refresh to get a new link.')
    expect(shownLink()).toBe('No link shown')
    expect(screen.queryByRole('img', { name: 'Artoria Remote pairing QR code' })).toBeNull()
    expect(screen.getByText('Refresh to get a new link.')).toBeTruthy()
    expect(button('Copy web link').disabled).toBe(true)
    expect(mobile.getWebPairingQR).toHaveBeenCalledTimes(1)

    fireEvent.click(button('Refresh QR code'))
    await settle()
    expect(shownLink()).toContain('pairing=link-2')
    expect(shownLinkUse()).toMatch(/0[34]:\d\d/)
  })

  it('can be refreshed on a network tab too', async () => {
    const { grants } = installRemotePageApi()
    await openPage(<MobilePage />)
    fireEvent.click(remoteTab(2))
    await settle()
    fireEvent.click(button('Open the port and create a link'))
    await settle()
    const used = grants.at(-1)!.deviceId
    expect(shownLink()).toContain(`pairing=${used}`)

    grants.splice(0, grants.length, usedUp(used))
    fireEvent.focus(window)
    await settle()
    expect(shownLinkUse()).toBe('Already used. Refresh to get a new link.')
    expect(shownLink()).toBe('No link shown')

    fireEvent.click(button('Refresh QR code'))
    await settle()
    expect(shownLink()).toContain(`pairing=${grants.at(-1)!.deviceId}`)
    expect(shownLink()).not.toContain(`pairing=${used}`)
  })

  it('is noticed while the page stays open after the first connection', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { grants } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
      await openPage(<MobilePage />)
      grants.splice(0, grants.length, grant('link-1', 5000, 'Phone'))
      await vi.advanceTimersByTimeAsync(4_100)
      await settle()
      expect(shownLinkUse()).toBe('In use, revoke to disable')

      grants.splice(0, grants.length, usedUp('link-1'))
      await vi.advanceTimersByTimeAsync(4_100)
      await settle()
      expect(shownLinkUse()).toBe('Already used. Refresh to get a new link.')
    } finally {
      vi.useRealTimers()
    }
  })
})
