import type React from 'react'
import { cn } from '@/lib/class-names'

/** Artoria's four-point star (active nav item, working node, 新对话). Colour and glow come from `.art-star`. */
export function ArtStarGlyph({
  size = 15,
  className
}: {
  size?: number
  className?: string
}): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      className={cn('art-star shrink-0', className)}
      fill="currentColor"
    >
      <path d="M12 2c.6 6 4 9.4 10 10-6 .6-9.4 4-10 10-.6-6-4-9.4-10-10 6-.6 9.4-4 10-10z" />
    </svg>
  )
}
