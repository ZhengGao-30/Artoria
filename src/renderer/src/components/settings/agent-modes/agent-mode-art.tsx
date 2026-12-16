import type React from 'react'
import { animeAssetUrl, type AnimeModeIconId } from '@/assets/anime/anime-assets'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import type { AgentModeKind } from '../../../../../shared/agent-modes/agent-mode-types'

const ICON: Partial<Record<AgentModeKind, AnimeModeIconId>> = {
  research: 'mode-research-icon',
  engineering: 'mode-engineering-icon'
}

/** A face icon for a built-in mode's chip; custom modes keep a text-only chip. */
export function AgentModeChipIcon({ kind }: { kind: AgentModeKind }): React.JSX.Element | null {
  const enabled = useAnimeDecorations()
  const id = ICON[kind]
  const src = enabled && id ? animeAssetUrl(id) : undefined
  if (!src) {
    return null
  }
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      className="pointer-events-none size-5 shrink-0 select-none rounded-full object-cover ring-1 ring-foreground/10"
    />
  )
}
