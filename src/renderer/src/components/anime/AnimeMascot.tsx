import type React from 'react'
import { cn } from '@/lib/class-names'
import { animeAssetUrl, type AnimeAssetId } from '@/assets/anime/anime-assets'
import { useAnimeDecorations } from './use-anime-decorations'

/** A decorative mascot picture; renders nothing while anime decorations are off. */
export function AnimeMascot({
  id,
  className,
  float = false
}: {
  id: AnimeAssetId
  className?: string
  /** A slow idle bob; still under reduced motion. */
  float?: boolean
}): React.JSX.Element | null {
  const enabled = useAnimeDecorations()
  if (!enabled) {
    return null
  }
  return (
    <img
      src={animeAssetUrl(id)}
      alt=""
      aria-hidden
      draggable={false}
      loading="lazy"
      decoding="async"
      data-anime-mascot={id}
      className={cn(
        'pointer-events-none select-none object-contain',
        float && 'anime-float',
        className
      )}
    />
  )
}
