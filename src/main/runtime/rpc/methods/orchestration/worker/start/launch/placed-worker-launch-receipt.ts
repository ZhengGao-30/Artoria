import type { LaunchAccountPlacement } from '../../../../../../../providers/accounts/launch-account-inflight'
import type { OrchestrationWorkerLaunchReceipt } from './worker-launch-preferences'

/** A chat worker launches with the model and effort its session was seeded with, not only those the caller asked for. */
export function structuredWorkerLaunchReceipt(
  receipt: OrchestrationWorkerLaunchReceipt,
  options: Readonly<Record<string, string>> | undefined
): OrchestrationWorkerLaunchReceipt {
  return {
    ...receipt,
    effective: {
      ...(receipt.effective ?? receipt.requested),
      model: options?.model ?? null,
      effort: options?.effort ?? null
    }
  }
}

export function withWorkerLaunchAccount(
  receipt: OrchestrationWorkerLaunchReceipt,
  account: LaunchAccountPlacement | undefined
): OrchestrationWorkerLaunchReceipt {
  return account
    ? { ...receipt, account: { accountId: account.accountId, reason: account.reason } }
    : receipt
}
