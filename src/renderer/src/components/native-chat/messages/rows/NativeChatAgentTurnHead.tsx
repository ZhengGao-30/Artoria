import { useContext } from 'react'
import { AnimeMascotContext } from '@/components/anime/use-anime-mascot-mood'
import { AnimeMoodAvatar, astralAgentKey } from '@/components/anime/AnimeMoodAvatar'
import { formatAgentTypeLabel } from '../../../../../../shared/agent-status/presentation/agent-type-label'

/** The head of an agent's run on the chat spine: her avatar on the line (wearing her mood), her
 *  name in her colour and the model she reports, as quiet text. Only single-agent (Astral) chats draw it. */
export function NativeChatAgentTurnHead({
  live,
  agent
}: {
  /** The latest run wears her live mood and model; earlier runs keep a calm face. */
  live: boolean
  /** Who spoke this run, which a harness switch can make another agent than the stage's. */
  agent: string | null | undefined
}): React.JSX.Element | null {
  const mascot = useContext(AnimeMascotContext)
  if (!mascot || !agent) {
    return null
  }
  const name = formatAgentTypeLabel(agent)
  const model = live && agent === mascot.agent ? mascot.model : null
  return (
    <div className="native-chat-astral-head" data-astral-agent={astralAgentKey(agent)}>
      <span className="native-chat-astral-head-node">
        <AnimeMoodAvatar
          agent={agent}
          mood={live ? mascot.mood : 'neutral'}
          size={24}
          fallback={<span className="native-chat-astral-head-initial">{name.slice(0, 1)}</span>}
        />
      </span>
      <b>{name}</b>
      {model ? <span className="native-chat-astral-model">{model}</span> : null}
    </div>
  )
}
