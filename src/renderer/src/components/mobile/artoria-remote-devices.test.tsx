// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { grant, installRemotePageApi, settle } from './artoria-remote-page.fixture'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }))

const NO_DEVICES = /No paired phones or remote browsers yet/

// The list is kept for the whole window, so every test starts with a page that never read one.
async function openPanel(): Promise<void> {
  const { render } = await import('@testing-library/react')
  const { ArtoriaAuthorizedDevicesPanel } = await import('./ArtoriaAuthorizedDevicesPanel')
  render(<ArtoriaAuthorizedDevicesPanel />)
  await settle()
}

beforeEach(() => {
  vi.resetModules()
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the list of devices with access', () => {
  it('says that there are none only after reading an empty list', async () => {
    installRemotePageApi()
    await openPanel()

    expect(screen.getByText(NO_DEVICES)).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('does not call a list it never read empty, and reads it on request', async () => {
    const { mobile, grants } = installRemotePageApi()
    grants.push(grant('phone', 5000, 'Kitchen tablet'))
    mobile.listRuntimeAccessGrants.mockRejectedValueOnce(new Error('unreadable'))
    await openPanel()

    expect(screen.queryByText(NO_DEVICES)).toBeNull()
    expect(screen.queryByText(/\d authorized/)).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('could not be read')

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await settle()
    expect(screen.getByText('Kitchen tablet')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([
    ['with devices', [grant('phone', 5000, 'Kitchen tablet')]],
    ['without devices', []]
  ])('keeps the last list %s when it cannot be read again', async (_case, known) => {
    const { mobile, grants } = installRemotePageApi()
    grants.push(...known)
    await openPanel()

    mobile.listDevices.mockRejectedValue(new Error('unreadable'))
    fireEvent.focus(window)
    await settle()

    expect(screen.queryAllByText('Kitchen tablet')).toHaveLength(known.length)
    expect(screen.queryByText(NO_DEVICES)).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('could not be updated')
  })

  it.each(['phones', 'browsers'] as const)(
    'calls a device revoked only when it lost its access, also when the %s cannot be read',
    async (unread) => {
      const { mobile, grants } = installRemotePageApi()
      grants.push(grant('phone', 5000, 'Kitchen tablet'))
      await openPanel()
      const revoke = (): void => {
        fireEvent.click(screen.getByRole('button', { name: 'Disconnect and revoke' }))
      }

      mobile.revokeRuntimeAccess.mockResolvedValueOnce({ revoked: false })
      revoke()
      await settle()
      expect(toast.success).not.toHaveBeenCalled()
      expect(toast.error).toHaveBeenCalledTimes(1)
      expect(screen.getByText('Kitchen tablet')).toBeTruthy()

      // The host takes a revoked browser off its list.
      mobile.revokeRuntimeAccess.mockImplementationOnce(async () => {
        grants.length = 0
        return { revoked: true }
      })
      const failing = unread === 'phones' ? mobile.listDevices : mobile.listRuntimeAccessGrants
      failing.mockRejectedValue(new Error('unreadable'))
      revoke()
      await settle()
      expect(toast.success).toHaveBeenCalledTimes(1)
      expect(screen.queryByText('Kitchen tablet')).toBeNull()
      expect(screen.queryByText(NO_DEVICES)).toBeNull()
    }
  )

  it('does not call a browser revoked while a new list still shows it', async () => {
    const { mobile, grants } = installRemotePageApi()
    grants.push(grant('phone', 5000, 'Kitchen tablet'))
    await openPanel()

    mobile.listDevices.mockRejectedValue(new Error('unreadable'))
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect and revoke' }))
    await settle()
    expect(mobile.revokeRuntimeAccess).toHaveBeenCalledTimes(1)
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Kitchen tablet')).toBeTruthy()
  })

  it.each(['phones', 'browsers'] as const)(
    'shows and can revoke what it read when the %s could not be read',
    async (unread) => {
      const { mobile, grants } = installRemotePageApi()
      grants.push(grant('browser', 5000, 'Office browser'))
      const phones = [{ deviceId: 'phone', name: 'Pocket phone', pairedAt: 1000, lastSeenAt: 4000 }]
      mobile.listDevices.mockImplementation(async () => ({ devices: [...phones] }))
      mobile.revokeDevice.mockImplementation(async () => {
        phones.length = 0
        return { revoked: true }
      })
      mobile.revokeRuntimeAccess.mockImplementation(async () => {
        grants.length = 0
        return { revoked: true }
      })
      const failing = unread === 'phones' ? mobile.listDevices : mobile.listRuntimeAccessGrants
      failing.mockRejectedValue(new Error('unreadable'))
      const shown = unread === 'phones' ? 'Office browser' : 'Pocket phone'
      const missing = unread === 'phones' ? 'Pocket phone' : 'Office browser'
      await openPanel()

      expect(screen.getByText(shown)).toBeTruthy()
      expect(screen.queryByText(missing)).toBeNull()
      expect(screen.getByRole('alert').textContent).toContain('Part of the device list')
      expect(screen.getByRole('alert').textContent).toContain('could not be updated')
      // The number of devices with access is not known.
      expect(screen.queryByText(/\d authorized/)).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Disconnect and revoke' }))
      await settle()
      expect(toast.success).toHaveBeenCalledTimes(1)
      expect(unread === 'phones' ? mobile.revokeRuntimeAccess : mobile.revokeDevice).toBeCalledWith(
        { deviceId: unread === 'phones' ? 'browser' : 'phone' }
      )
      expect(screen.queryByText(shown)).toBeNull()
      expect(screen.queryByText(NO_DEVICES)).toBeNull()
      expect(screen.getByRole('alert').textContent).toContain('Part of the device list')
    }
  )

  it('updates the browsers while the phones it read earlier stay listed', async () => {
    const { mobile, grants } = installRemotePageApi()
    grants.push(grant('first', 5000, 'First browser'))
    mobile.listDevices.mockResolvedValueOnce({
      devices: [{ deviceId: 'phone', name: 'Pocket phone', pairedAt: 1000, lastSeenAt: 4000 }]
    })
    await openPanel()
    expect(screen.queryByRole('alert')).toBeNull()

    grants.splice(0, 1, grant('second', 6000, 'Second browser'))
    mobile.listDevices.mockRejectedValue(new Error('unreadable'))
    fireEvent.focus(window)
    await settle()
    expect(screen.getByText('Second browser')).toBeTruthy()
    expect(screen.queryByText('First browser')).toBeNull()
    expect(screen.getByText('Pocket phone')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('Part of the device list')

    mobile.listRuntimeAccessGrants.mockRejectedValue(new Error('unreadable'))
    fireEvent.focus(window)
    await settle()
    expect(screen.getByText('Second browser')).toBeTruthy()
    expect(screen.getByText('Pocket phone')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('the last list Artoria could read')
  })
})
