import { getStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { getLaunchAccountInFlight } from '../../../providers/accounts/launch-account-inflight'

/** Stop every running chat child for this agent, rejecting unless all are proven gone; chats remain and next send restarts them. */
export async function stopStructuredAgentChats(agent: string, label: string): Promise<void> {
  const host = getStructuredAgentSessionHost()
  if (!host) {
    return
  }
  const ids = host.loadedSessionIds().filter((id) => host.sessionAgent(id) === agent)
  // These chats stay open, so one started on a named account keeps it although its close forgets it.
  const inFlight = getLaunchAccountInFlight()
  const held = ids
    .filter((id) => inFlight.keepsDispatchedAccount(id))
    .map((id) => ({ id, placement: inFlight.chatPlacement(id) }))
  // Every close settles before the caller's fence releases, even when one rejects.
  const closes = await Promise.allSettled(ids.map((id) => host.close(id, 'evict')))
  held.forEach(({ id, placement }) => inFlight.markDispatchedSession(id, placement))
  // A close that could not prove its child gone keeps it loaded.
  const stillLoaded = host.loadedSessionIds().some((id) => ids.includes(id))
  if (stillLoaded || closes.some((close) => close.status === 'rejected')) {
    throw new Error(`Not every ${label} chat on this host could be stopped. Try again.`)
  }
}

/** How many chats of `agent` hold a running child that a stop would end. */
export function countStructuredAgentChats(agent: string): number {
  const host = getStructuredAgentSessionHost()
  return host ? host.loadedSessionIds().filter((id) => host.sessionAgent(id) === agent).length : 0
}
