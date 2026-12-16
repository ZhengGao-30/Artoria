import './anime-dome.css'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/class-names'
import { animeAssetUrl, animeAvatarIdForAgentName } from '@/assets/anime/anime-assets'
import { animeExpressionUrl, type AnimeExpression } from '@/assets/anime/anime-expressions'
import type { AnimeMascotMood } from './use-anime-mascot-mood'
import { useAnimeDecorations } from './use-anime-decorations'
import { useAnimeMotion } from './use-anime-motion'

const EXPRESSION: Record<AnimeMascotMood, AnimeExpression | null> = {
  neutral: null,
  working: 'working',
  happy: 'happy',
  oops: 'oops',
  sleepy: 'sleepy'
}

/** The avatar key (claude, gpt, ..., default) that names an agent's colour and art. */
export function astralAgentKey(agent: string | null | undefined): string {
  return animeAvatarIdForAgentName(agent).replace(/^avatar-/, '')
}

/** An agent's round chibi with an agent-coloured ring, wearing the expression for `mood`
 *  (crossfaded at the lively level). Renders `fallback` while anime decorations are off. */
export function AnimeMoodAvatar({
  agent,
  mood = 'neutral',
  size,
  className,
  fallback = null
}: {
  agent: string | null | undefined
  mood?: AnimeMascotMood
  size: number
  className?: string
  fallback?: ReactNode
}): ReactNode {
  const decorations = useAnimeDecorations()
  const moving = useAnimeMotion() === 'lively'
  if (!decorations) {
    return fallback
  }
  const avatar = animeAvatarIdForAgentName(agent)
  const expression = EXPRESSION[mood]
  const src = (expression && animeExpressionUrl(avatar, expression)) || animeAssetUrl(avatar)
  return (
    <span
      aria-hidden
      className={cn('astral-mood-avatar', className)}
      data-astral-agent={astralAgentKey(agent)}
      style={{ width: size, height: size }}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img
          key={src}
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          initial={moving ? { opacity: 0, scale: 0.9 } : false}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: moving ? 0.22 : 0 }}
        />
      </AnimatePresence>
    </span>
  )
}
