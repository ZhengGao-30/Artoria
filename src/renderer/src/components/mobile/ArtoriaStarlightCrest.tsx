import './artoria-starlight-crest.css'
import { useId } from 'react'
import type React from 'react'
import { cn } from '@/lib/class-names'

/**
 * Artoria Starlight Crest: a three-point golden crown over the four-point star,
 * crossed by an astral orbit ring (matches Style 1 · 星冕棱镜).
 */
export function ArtoriaStarlightCrest({
  size = 32,
  className
}: {
  size?: number
  className?: string
}): React.JSX.Element {
  const uid = useId()
  const starGradId = `art-crest-star-${uid}`
  const goldGradId = `art-crest-gold-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden
      className={cn('art-starlight-crest shrink-0', className)}
    >
      <defs>
        <linearGradient id={starGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--art-crest-star-0)" />
          <stop offset="0.55" stopColor="var(--art-crest-star-1)" />
          <stop offset="1" stopColor="var(--art-crest-star-2)" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--art-crest-gold-0)" />
          <stop offset="1" stopColor="var(--art-crest-gold-1)" />
        </linearGradient>
      </defs>
      <ellipse
        cx="24"
        cy="27.5"
        rx="20"
        ry="7"
        transform="rotate(-24 24 27.5)"
        fill="none"
        stroke={`url(#${goldGradId})`}
        strokeWidth="1.35"
        opacity="0.78"
      />
      <path
        transform="translate(9.6 13.1) scale(1.2)"
        fill={`url(#${starGradId})`}
        d="M12 2c.6 6 4 9.4 10 10-6 .6-9.4 4-10 10-.6-6-4-9.4-10-10 6-.6 9.4-4 10-10z"
      />
      <path
        fill={`url(#${goldGradId})`}
        d="M14.5 12.5 12.6 5.4l5.6 3.7L24 3l5.8 6.1 5.6-3.7-1.9 7.1z"
      />
      <path
        fill="var(--art-crest-gold-1)"
        d="M39 33l.9 2.1L42 36l-2.1.9L39 39l-.9-2.1L36 36l2.1-.9z"
      />
    </svg>
  )
}
