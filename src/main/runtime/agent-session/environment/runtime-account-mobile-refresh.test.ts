import { afterEach, expect, it, vi } from 'vitest'
import type { RuntimeAccountServices } from './runtime-account-services'
import { RuntimeAccountController } from './runtime-account-controller'

afterEach(() => vi.useRealTimers())

it.each(['the general refresh', 'the Codex accounts'])(
  'answers a phone within its 30 s timeout while %s never finishes',
  async (stuck) => {
    vi.useFakeTimers()
    const read = (name: string) => () =>
      name === stuck ? new Promise<void>(() => {}) : Promise.resolve()
    const controller = new RuntimeAccountController()
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the phone's refresh only starts these reads.
    controller.setServices({
      rateLimits: {
        refresh: read('the general refresh'),
        fetchInactiveCodexAccountsOnOpen: read('the Codex accounts'),
        fetchInactiveAntigravityAccountsOnOpen: async () => {}
      }
    } as unknown as RuntimeAccountServices)
    let answered = false
    void controller.refreshForMobile().then(() => {
      answered = true
    })
    await vi.advanceTimersByTimeAsync(25_000)
    expect(answered).toBe(true)
  }
)
