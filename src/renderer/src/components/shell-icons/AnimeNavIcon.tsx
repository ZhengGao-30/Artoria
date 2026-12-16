import type React from 'react'
import type { LucideProps } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { AnimeIconName } from '@/assets/anime/icons/anime-icons'

type LucideLike = React.ComponentType<LucideProps>

/**
 * A shell navigation icon: always the lucide icon, since chrome icons at rest stay neutral (colour v2). `name` keeps
 * the pastel art's id for callers; the art stays on disk but no longer paints chrome.
 */
export function AnimeNavIcon({
  fallback: Fallback,
  size = 18,
  className,
  fallbackClassName,
  strokeWidth = 1.5
}: {
  name: AnimeIconName
  fallback: LucideLike
  size?: number
  className?: string
  /** Lucide-only classes (e.g. a muted tint). */
  fallbackClassName?: string
  strokeWidth?: number
}): React.JSX.Element {
  return (
    <Fallback
      size={size}
      className={cn(className, fallbackClassName)}
      strokeWidth={strokeWidth}
      aria-hidden
    />
  )
}

/** A sidebar section heading's 16px icon: always the muted lucide glyph, since chrome icons at rest stay neutral. */
export function SectionHeadingIcon({
  fallback: Fallback
}: {
  fallback: LucideLike
}): React.JSX.Element {
  return <Fallback size={16} className="text-muted-foreground" strokeWidth={1.5} aria-hidden />
}
