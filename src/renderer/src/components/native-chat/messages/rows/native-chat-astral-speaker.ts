import type { NativeChatTranscriptSlot } from '../../conversation/slots/native-chat-transcript-slots'

/** Who speaks a transcript row on the chat spine: the person at this keyboard, another sender
 *  (another agent's mail, a connector's ask) or the chat's own agent (replies, tools, notices). */
export type NativeChatAstralSpeaker = 'you' | 'other' | 'agent'

export function nativeChatAstralSpeaker(
  slot: NativeChatTranscriptSlot | undefined
): NativeChatAstralSpeaker {
  if (slot?.kind !== 'message' || slot.message.role !== 'user') {
    return 'agent'
  }
  return slot.message.from || slot.message.asker ? 'other' : 'you'
}

/** Whether this row opens a run of the agent's rows, so it carries her avatar and name. */
export function nativeChatAstralStartsAgentRun(
  slots: readonly NativeChatTranscriptSlot[],
  index: number
): boolean {
  return (
    nativeChatAstralSpeaker(slots[index]) === 'agent' &&
    (index === 0 || nativeChatAstralSpeaker(slots[index - 1]) !== 'agent')
  )
}

/** Each run head's agent: the latest harness switch above it, the first switch's old agent before any, else the stage's. */
export function nativeChatAstralRunAgents(
  slots: readonly NativeChatTranscriptSlot[],
  stageAgent: string | null
): ReadonlyMap<number, string | null> {
  const switchOf = (slot: NativeChatTranscriptSlot) => {
    if (slot.kind !== 'message') {
      return undefined
    }
    for (const block of slot.message.blocks) {
      if ('harnessSwitch' in block && block.harnessSwitch) {
        return block.harnessSwitch
      }
    }
    return undefined
  }
  const first = slots.find((slot) => switchOf(slot) !== undefined)
  let agent: string | null = (first && switchOf(first)?.fromAgent) ?? stageAgent
  const heads = new Map<number, string | null>()
  slots.forEach((slot, index) => {
    agent = switchOf(slot)?.toAgent ?? agent
    if (nativeChatAstralStartsAgentRun(slots, index)) {
      heads.set(index, agent)
    }
  })
  return heads
}
