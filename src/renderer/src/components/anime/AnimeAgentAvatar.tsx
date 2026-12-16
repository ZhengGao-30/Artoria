import type React from 'react'
import { cn } from '@/lib/class-names'
import { animeAssetUrl, animeAvatarIdForAgent } from '@/assets/anime/anime-assets'
import type { TerminalAgent } from '../../../../shared/agent-status/identity/terminal-agent'

/** A chibi avatar standing in for an agent's brand icon while anime decorations are on. */
export function AnimeAgentAvatar({
  agent,
  size = 14,
  className,
  monochrome = false,
  badge
}: {
  agent: TerminalAgent | null | undefined
  size?: number
  className?: string
  monochrome?: boolean
  /** The agent's own icon, pinned to the corner when the avatar is generic and large enough to show it. */
  badge?: React.ReactNode
}): React.JSX.Element {
  const id = animeAvatarIdForAgent(agent)
  const img = (
    <img
      src={animeAssetUrl(id)}
      width={size}
      height={size}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      data-anime-avatar={id}
      className={cn(
        'shrink-0 rounded-full object-cover ring-1 ring-foreground/10',
        monochrome && 'grayscale opacity-75',
        badge ? undefined : className
      )}
    />
  )
  if (!badge) {
    return img
  }
  return (
    <span
      className={cn('relative inline-flex shrink-0', className)}
      style={{ width: size, height: size }}
    >
      {img}
      <span className="absolute -right-0.5 -bottom-0.5 flex rounded-full bg-background p-px">
        {badge}
      </span>
    </span>
  )
}
