// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MobilePage from './MobilePage'
import {
  addressButton,
  deferred,
  grant,
  installRemotePageApi,
  openPage,
  remoteTab,
  RUNNING_TUNNEL,
  SECOND_LAN_ADDRESS,
  settle,
  shownLink,
  shownLinkUse,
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
const refreshButton = (): HTMLElement => screen.getByRole('button', { name: 'Refresh QR code' })

async function openLanLink(): Promise<void> {
  fireEvent.click(remoteTab(1))
  await settle()
  fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))
  await settle()
}

async function lookAgain(): Promise<void> {
  fireEvent.focus(window)
  await settle()
}

beforeEach(() => {
  window.localStorage.clear()
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('refreshing a link', () => {
  it('reports a new link only after it was made, and says what still works', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)
    await openLanLink()
    const answer = deferred<ReturnType<typeof webOffer>>()
    mobile.getWebPairingQR.mockReturnValueOnce(answer.promise)

    fireEvent.click(refreshButton())
    await settle()
    expect(mobile.getWebPairingQR).toHaveBeenLastCalledWith(
      expect.objectContaining({ rotate: true })
    )
    expect(toast.success).not.toHaveBeenCalled()

    answer.resolve(webOffer('link-new'))
    await settle()
    expect(shownLink()).toContain('pairing=link-new')
    expect(toast.success).toHaveBeenCalledTimes(1)
    const message = String(vi.mocked(toast.success).mock.calls[0]?.[0])
    expect(message).toContain('that no device used stopped working')
    expect(message).toContain('already connected keeps its access until you revoke it')
  })

  it.each([
    ['is refused', { available: false as const, reason: 'device_registry_unavailable' }],
    ['throws', new Error('ipc failed')]
  ])('shows the failure and no success when the request %s', async (_case, answer) => {
    const { mobile } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
    await openPage(<MobilePage />)
    expect(shownLink()).toContain('pairing=link-1')
    if (answer instanceof Error) {
      mobile.getWebPairingQR.mockRejectedValueOnce(answer)
    } else {
      mobile.getWebPairingQR.mockResolvedValueOnce(answer)
    }

    fireEvent.click(refreshButton())
    await settle()

    expect(toast.success).not.toHaveBeenCalled()
    expect(
      screen.getByText(/The link was not refreshed, and the earlier one may still work\./)
    ).toBeTruthy()
    expect(shownLink()).not.toContain('pairing=')
  })

  it('ignores a late answer for another tab', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)
    await openLanLink()
    const answer = deferred<ReturnType<typeof webOffer>>()
    mobile.getWebPairingQR.mockReturnValueOnce(answer.promise)
    fireEvent.click(refreshButton())

    fireEvent.click(remoteTab(2))
    await settle()
    answer.resolve(webOffer('late'))
    await settle()
    expect(shownLink()).toBe('No link shown')
    fireEvent.click(remoteTab(1))
    await settle()
    expect(shownLink()).toBe('No link shown')
    expect(toast.success).not.toHaveBeenCalled()
  })

  it.each([
    ['a link', webOffer('late')],
    ['a failure', { available: false as const, reason: 'invalid_advertised_endpoint' }]
  ])('ignores %s that arrives for an address no longer shown', async (_case, late) => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)
    fireEvent.click(remoteTab(1))
    await settle()
    const answer = deferred<typeof late>()
    mobile.getWebPairingQR.mockReturnValueOnce(answer.promise)
    fireEvent.click(screen.getByRole('button', { name: CREATE_LINK }))

    fireEvent.click(addressButton(SECOND_LAN_ADDRESS))
    await settle()
    answer.resolve(late)
    await settle()

    expect(shownLink()).toBe('No link shown')
    expect(screen.queryByText(/can’t be used for a link/)).toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: CREATE_LINK }).disabled).toBe(
      false
    )
  })
})

describe('what a link is worth', () => {
  it('counts down only until a device connects, then says how to disable it', async () => {
    const { grants } = installRemotePageApi()
    await openPage(<MobilePage />)
    await openLanLink()
    expect(shownLinkUse()).toMatch(/0[34]:\d\d/)

    grants.splice(0, grants.length, grant('link-1', 5000, 'Phone'))
    await lookAgain()

    expect(shownLinkUse()).toBe('In use, revoke to disable')
    expect(shownLink()).toContain('pairing=link-1')
  })

  it('stops showing a link that was revoked', async () => {
    const { grants } = installRemotePageApi()
    await openPage(<MobilePage />)
    await openLanLink()

    grants.splice(0)
    await lookAgain()

    expect(shownLinkUse()).toBe('This link no longer works')
    expect(shownLink()).toBe('No link shown')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Copy web link' }).disabled).toBe(
      true
    )
  })

  it('does not take a list it could not read as proof that a link is gone', async () => {
    const { mobile } = installRemotePageApi()
    await openPage(<MobilePage />)
    await openLanLink()

    mobile.listRuntimeAccessGrants.mockRejectedValue(new Error('unreadable'))
    await lookAgain()

    expect(shownLink()).toContain('pairing=link-1')
    expect(shownLinkUse()).toMatch(/0[34]:\d\d/)
  })

  it('renews an expired tunnel link without cancelling others, and leaves a used one alone', async () => {
    const { mobile, grants } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
    mobile.getWebPairingQR.mockResolvedValueOnce(webOffer('old', { expiresAt: Date.now() - 1 }))
    await openPage(<MobilePage />)
    expect(mobile.getWebPairingQR.mock.calls).toEqual([
      [{ usePublicTunnel: true }],
      [{ usePublicTunnel: true }]
    ])
    cleanup()

    mobile.getWebPairingQR.mockClear()
    mobile.getWebPairingQR.mockResolvedValueOnce(webOffer('used', { expiresAt: Date.now() - 1 }))
    grants.splice(0, grants.length, grant('used', 5000))
    await openPage(<MobilePage />)
    expect(mobile.getWebPairingQR).toHaveBeenCalledTimes(1)
    expect(shownLinkUse()).toBe('In use, revoke to disable')
  })
})
