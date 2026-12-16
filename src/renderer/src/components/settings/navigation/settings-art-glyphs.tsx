import type React from 'react'
import { cn } from '@/lib/class-names'

const STAR_PATH = 'M5 0 6.1 3.9 10 5 6.1 6.1 5 10 3.9 6.1 0 5 3.9 3.9Z'

/** The four-point star of the current page, group headings and the CTA. */
export function ArtStarGlyph({
  className,
  glow = true
}: {
  className?: string
  glow?: boolean
}): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 10 10"
      aria-hidden
      className={cn('size-3 shrink-0', glow ? 'art-star' : 'text-art-star', className)}
    >
      <path d={STAR_PATH} fill="currentColor" />
    </svg>
  )
}
