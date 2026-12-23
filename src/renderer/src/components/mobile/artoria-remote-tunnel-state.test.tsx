// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MobilePage from './MobilePage'
import {
  IDLE_TUNNEL,
  installRemotePageApi,
  openPage,
  RUNNING_TUNNEL,
  settle,
  shownLink,
  STUCK_TUNNEL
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

const START_TUNNEL = /Start HTTPS tunnel|Start public tunnel/

beforeEach(() => {
  window.localStorage.clear()
  vi.mocked(toast.error).mockClear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('a tunnel that is being stopped', () => {
  it('is not shown as stopped while its process is still there, and can be stopped again', async () => {
    const { mobile, setTunnel } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
    await openPage(<MobilePage />)
    mobile.stopPublicTunnel.mockResolvedValueOnce(STUCK_TUNNEL)

    fireEvent.click(screen.getByRole('button', { name: 'Close tunnel' }))
    await settle()

    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('could not be stopped'))
    expect(screen.getByText('The public tunnel may still be running')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain(
      'links already handed out may still work'
    )
    expect(screen.queryByText('Public tunnel not running')).toBeNull()
    expect(screen.queryByRole('button', { name: START_TUNNEL })).toBeNull()
    expect(shownLink()).toBe('Tunnel may still be running')
    expect(mobile.getWebPairingQR).toHaveBeenCalledTimes(1)

    mobile.stopPublicTunnel.mockResolvedValueOnce(IDLE_TUNNEL)
    fireEvent.click(screen.getByRole('button', { name: 'Try closing again' }))
    await settle()
    expect(mobile.stopPublicTunnel).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Public tunnel not running')).toBeTruthy()
    expect(screen.queryByText('The public tunnel may still be running')).toBeNull()

    setTunnel({ ...RUNNING_TUNNEL, state: 'stopping' })
    expect(screen.queryByText('Public tunnel not running')).toBeNull()
    expect(screen.queryByRole('button', { name: START_TUNNEL })).toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Close tunnel' }).disabled).toBe(
      true
    )
  })

  it('says that it may still run when the stop request itself fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { mobile } = installRemotePageApi({ tunnel: RUNNING_TUNNEL })
    await openPage(<MobilePage />)
    mobile.stopPublicTunnel.mockRejectedValueOnce(new Error('ipc failed'))

    fireEvent.click(screen.getByRole('button', { name: 'Close tunnel' }))
    await settle()

    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('may still be running'))
    expect(screen.getByRole('button', { name: 'Close tunnel' })).toBeTruthy()
  })
})

it('explains a tunnel error in its own words', async () => {
  installRemotePageApi({
    tunnel: {
      ...IDLE_TUNNEL,
      state: 'error',
      errorCode: 'edge_unreachable',
      errorMessage: 'internal detail'
    }
  })
  const { container } = await openPage(<MobilePage />)

  expect(screen.getByRole('alert').textContent).toContain('could not reach Cloudflare')
  expect(container.textContent).not.toContain('internal detail')
})
