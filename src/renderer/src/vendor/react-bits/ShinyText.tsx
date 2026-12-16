// Re-implemented after React Bits' ShinyText idea (see README.md); not upstream source.
import './shiny-text.css'
import { useState, type ElementType, type ReactNode } from 'react'
import { cn } from '@/lib/class-names'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'

/** Text with a one-shot shine sweep on mount and again on hover. Plain text while motion is off. */
export function ShinyText({
  as: Tag = 'span',
  className,
  children
}: {
  as?: ElementType
  className?: string
  children: ReactNode
}): React.JSX.Element {
  const level = useAnimeMotion()
  const [sweep, setSweep] = useState(0)
  const shine = level !== 'off'
  return (
    <Tag
      className={cn('rb-shiny-text', className)}
      data-shine={shine ? sweep % 2 : undefined}
      onPointerEnter={shine ? () => setSweep((value) => value + 1) : undefined}
    >
      {children}
    </Tag>
  )
}
