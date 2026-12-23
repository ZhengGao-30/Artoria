import { afterEach, beforeEach, expect, it } from 'vitest'
import { noteChatConversationClosed } from '../../../providers/accounts/launch-account-chat-lifecycle'
import { getLaunchAccountInFlight } from '../../../providers/accounts/launch-account-inflight'
import { stopStructuredAgentChats } from '../../../runtime/agent-session/lifecycle/structured-agent-chat-stop'
import { setStructuredAgentSessionHost } from '../host/structured-agent-session-registry'
import { HOST_TEST_SESSION as SESSION } from '../host/testing/structured-agent-session-host-test-data.test-fixture'
import {
  createRestTestRig,
  foundRestTestChat,
  type RestTestRig
} from '../host/testing/structured-agent-session-rest-test-rig.test-fixture'

const PLACED = { provider: 'codex', accountId: 'account2', reason: 'requested' } as const
const inFlight = getLaunchAccountInFlight()
const counted = () => Object.fromEntries(inFlight.counts('codex'))

let rig: RestTestRig

beforeEach(async () => {
  rig = await createRestTestRig({ onConversationClosed: noteChatConversationClosed })
  await foundRestTestChat(rig)
  inFlight.markDispatchedSession(SESSION, PLACED)
  inFlight.markChatWorking(SESSION)
  expect(counted()).toEqual({ account2: 1 })
})

afterEach(async () => {
  setStructuredAgentSessionHost(null)
  inFlight.unmarkDispatchedSession(SESSION)
  await rig.dispose()
})

it.each(['user-close', 'evict'] as const)(
  'a %s during a turn releases the account count and forgets the chat',
  async (cause) => {
    await rig.host.close(SESSION, cause)
    expect(counted()).toEqual({})
    expect(inFlight.isDispatchedSession(SESSION)).toBe(false)
    expect(inFlight.chatPlacement(SESSION)).toBeUndefined()
  }
)

it('closing a chat with no agent running releases the account count and forgets it', async () => {
  await rig.restart()
  await rig.host.close(SESSION, 'user-close')
  expect(rig.adapter.acquire).toHaveBeenCalledTimes(1)
  expect(counted()).toEqual({})
  expect(inFlight.isDispatchedSession(SESSION)).toBe(false)
})

it('stopping every agent of a provider keeps an open chat on the account it was started on', async () => {
  setStructuredAgentSessionHost(rig.host)
  await stopStructuredAgentChats('codex', 'Codex')
  expect(counted()).toEqual({})
  expect(inFlight.isDispatchedSession(SESSION)).toBe(true)
  expect(inFlight.chatPlacement(SESSION)).toEqual(PLACED)
})

it('stopping every agent of a provider ends the stay of a chat placed for its first turn only', async () => {
  inFlight.markDispatchedSession(SESSION, PLACED, 'first-turn')
  setStructuredAgentSessionHost(rig.host)
  await stopStructuredAgentChats('codex', 'Codex')
  expect(counted()).toEqual({})
  expect(inFlight.isDispatchedSession(SESSION)).toBe(false)
})
