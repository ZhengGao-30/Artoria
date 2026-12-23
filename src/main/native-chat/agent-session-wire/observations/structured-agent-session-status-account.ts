import { agentSessionAccountHomePath } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import type { AgentSessionConversationView } from '../../../../shared/agent-session/lifecycle/leases/agent-session-conversation-view'
import type { AgentSessionStatusSummary } from '../../../../shared/agent-session/agent-session-wire'
import { extractManagedAccountIdFromHomePath } from '../../../../shared/agent-accounts/managed-account-home-path'

/** The saved account the chat last ran on, or was created on before its first launch. */
export function structuredSummaryAccount(
  record: Pick<AgentSessionConversationView, 'provider' | 'accountHome' | 'launchedAccount'> | null
): Pick<AgentSessionStatusSummary, 'accountId'> {
  if (!record) {
    return {}
  }
  const accountId =
    record.launchedAccount?.accountId ??
    extractManagedAccountIdFromHomePath(
      record.provider,
      agentSessionAccountHomePath(record.launchedAccount?.accountHome ?? record.accountHome)
    )
  return accountId ? { accountId } : {}
}
