import { useContext } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { AnimeMascotContext, type AnimeMascotMood } from '@/components/anime/use-anime-mascot-mood'
import { AnimeMoodAvatar, astralAgentKey } from '@/components/anime/AnimeMoodAvatar'
import { formatAgentTypeLabel } from '../../../../../../shared/agent-status/presentation/agent-type-label'
import type { Translate } from '@/i18n/use-translate'

const NAME_SLOT = '\u0000'

function stateLine(mood: AnimeMascotMood, t: Translate): string | null {
  switch (mood) {
    case 'working':
      return t('astralChat.console.stateWorking', "She's working; new messages queue")
    case 'oops':
      return t('astralChat.console.stateWaiting', 'She is waiting for your answer')
    case 'happy':
      return t('astralChat.console.stateDone', 'Just finished')
    case 'sleepy':
      return t('astralChat.console.stateSleepy', 'Dozing; a message wakes her')
    default:
      return null
  }
}

/** The tab rising from the console's top-left corner: who receives the message ("Talk to Claude"),
 *  her avatar wearing her mood, and her live state. Takes 28px in the flow above the console. */
export function NativeChatConsoleNameTab({
  agent
}: {
  agent: string | undefined
}): React.JSX.Element | null {
  const t = useTranslate()
  const mascot = useContext(AnimeMascotContext)
  const shown = mascot?.agent ?? agent
  if (!shown) {
    return null
  }
  const mood = mascot?.mood ?? 'neutral'
  const name = formatAgentTypeLabel(shown)
  const [before, after = ''] = t('astralChat.console.talkTo', 'Talk to {{agent}}', {
    agent: NAME_SLOT
  }).split(NAME_SLOT)
  const state = stateLine(mood, t)
  return (
    <div className="native-chat-console-tab-row" data-astral-agent={astralAgentKey(shown)}>
      <div className="native-chat-console-tab" data-astral-mood={mood}>
        <AnimeMoodAvatar
          agent={shown}
          mood={mood}
          size={24}
          className="native-chat-console-tab-avatar"
          fallback={<span className="native-chat-console-tab-dot" aria-hidden />}
        />
        <span className="native-chat-console-tab-text">
          {before}
          <b>{name}</b>
          {after}
          {state ? <span className="native-chat-console-tab-state"> · {state}</span> : null}
        </span>
      </div>
    </div>
  )
}
