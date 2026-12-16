import { motion } from 'motion/react'
import { useContext } from 'react'
import { animeAssetUrl, animeBustIdFor } from '@/assets/anime/anime-assets'
import { useAnimeMotion } from './use-anime-motion'
import { DomeWindow } from './DomeWindow'
import { astralAgentKey } from './AnimeMoodAvatar'
import { AnimeMascotContext } from './use-anime-mascot-mood'

/** An empty chat's greeting character in a dome window. */
export function AnimeGreetingBust({
  agent
}: {
  agent: string | null | undefined
}): React.JSX.Element {
  const mood = useContext(AnimeMascotContext)?.mood ?? 'neutral'
  // The agent's own character, as on its avatars, so nothing swaps after the first message.
  const id = animeBustIdFor(agent)
  const level = useAnimeMotion()
  const entrance =
    level === 'lively'
      ? {
          initial: { opacity: 0, y: 28, scale: 0.96 },
          transition: { type: 'spring' as const, stiffness: 260, damping: 18, mass: 0.9 }
        }
      : level === 'subtle'
        ? { initial: { opacity: 0, y: 8 }, transition: { duration: 0.22 } }
        : { initial: false as const, transition: { duration: 0 } }
  return (
    <motion.span
      className="relative inline-flex"
      aria-hidden
      data-anime-bust={id}
      initial={entrance.initial}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={entrance.transition}
    >
      <DomeWindow
        art={animeAssetUrl(id)}
        agentKey={astralAgentKey(agent)}
        width={220}
        height={290}
        artWidth={330}
        artOffset={8}
        mood={mood}
        className="astral-greeting-dome"
      />
    </motion.span>
  )
}
