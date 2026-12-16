import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import type { LaunchAccountProvider } from '../agent-accounts/launch-account-selection'
import type { ProviderAccountOrder } from '../agent-accounts/provider-account-order'
import { ProviderAccountOrderSchema } from './provider-account-order-schema'

/** Per provider, the account auto-dispatch keeps using while it has headroom. */
export type AccountDispatchPreferred = Partial<Record<LaunchAccountProvider, string>>

export type AccountDispatchSettings = {
  /** On by default: fresh agent launches go to the saved account with the most quota left. */
  accountAutoDispatch?: boolean
  accountDispatchPreferred?: AccountDispatchPreferred
}

const MAX_ACCOUNT_ID_LENGTH = 200

export const AccountDispatchPreferredSchema = lazyZodSchema(() =>
  z.object({
    claude: z.string().min(1).max(MAX_ACCOUNT_ID_LENGTH).optional(),
    codex: z.string().min(1).max(MAX_ACCOUNT_ID_LENGTH).optional(),
    gemini: z.string().min(1).max(MAX_ACCOUNT_ID_LENGTH).optional()
  } satisfies Record<LaunchAccountProvider, z.ZodType>)
)

/** Host-owned keys that decide which account a launch uses; the host acts on them for its own launches. */
export const ACCOUNT_ROUTING_HOST_SHAPE = {
  providerAccountOrder: ProviderAccountOrderSchema,
  accountAutoDispatch: lazyZodSchema(() => z.boolean()),
  accountDispatchPreferred: AccountDispatchPreferredSchema
}

/** Fresh objects per call, so no two settings records share a mutable default. */
export function accountRoutingDefaults(): {
  providerAccountOrder: ProviderAccountOrder
  accountAutoDispatch: boolean
  accountDispatchPreferred: AccountDispatchPreferred
} {
  return { providerAccountOrder: {}, accountAutoDispatch: true, accountDispatchPreferred: {} }
}

/** Keeps only preferences that still name a saved account. */
export function normalizeAccountDispatchPreferred(
  raw: unknown,
  rosters: Partial<Record<LaunchAccountProvider, readonly { id: string }[] | undefined>>
): AccountDispatchPreferred {
  if (!raw || typeof raw !== 'object') {
    return {}
  }
  const result: AccountDispatchPreferred = {}
  for (const provider of ['claude', 'codex', 'gemini'] as const) {
    const value: unknown = Reflect.get(raw, provider)
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_ACCOUNT_ID_LENGTH) {
      continue
    }
    const roster = rosters[provider]
    if (!roster || roster.some((account) => account.id === value)) {
      result[provider] = value
    }
  }
  return result
}
