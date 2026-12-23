import type { AgentSessionStatusSummary } from '../../../shared/agent-session/agent-session-wire'
import { launchAccountProviderOf } from './launch-account-dispatch'
import { getLaunchAccountInFlight } from './launch-account-inflight'
import { forgetWorkerChatLookup, isWorkerChat } from './launch-account-retention'

/** Counts a worker's or dispatched chat's turn on the account its agent really runs on. */
export function noteChatLaunchAccountStatus(
  summary: Pick<AgentSessionStatusSummary, 'sessionId' | 'status' | 'agent' | 'accountId'>
): void {
  const { sessionId, status, accountId } = summary
  const provider = summary.agent ? launchAccountProviderOf(summary.agent) : null
  getLaunchAccountInFlight().noteChatStatus(
    sessionId,
    status,
    provider && accountId
      ? { account: { provider, accountId }, isWorker: () => isWorkerChat(sessionId) }
      : undefined
  )
}

/** Ends what a chat holds of its account: its count, and once the chat itself is closed its mark.
 *  A worker reopened later finds its account through its saved row. */
export function noteChatConversationClosed(closed: {
  sessionId: string
  chatEnded: boolean
}): void {
  if (!closed.chatEnded) {
    getLaunchAccountInFlight().releaseUnreportedChatTurn(closed.sessionId)
    return
  }
  getLaunchAccountInFlight().unmarkDispatchedSession(closed.sessionId)
  forgetWorkerChatLookup(closed.sessionId)
}
