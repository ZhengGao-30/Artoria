import type React from 'react'
import { motion } from 'motion/react'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'

/**
 * Full-page views (Settings, Tasks, Automations…) enter with a fade and a 7px rise over 180ms. Entry only: leaving
 * is instant so navigation never waits. The wrapper is the same element at every motion level, so changing the level
 * (from Settings itself) never remounts the page; off just skips the entry animation.
 */
export function ShellPageTransition({
  viewKey,
  children
}: {
  viewKey: string
  children: React.ReactNode
}): React.JSX.Element {
  const level = useAnimeMotion()
  return (
    <motion.div
      key={viewKey}
      data-shell-page-transition=""
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      initial={level === 'off' ? false : { opacity: 0, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      transition={level === 'off' ? { duration: 0 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
