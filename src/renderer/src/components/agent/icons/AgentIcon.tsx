import type React from 'react'
import { cn } from '@/lib/class-names'
import { getAgentCatalog, getAgentLabel } from '../../../lib/agent-catalog/agent-catalog'
import { ClaudeIcon, DroidIcon, OpenAIIcon } from '@/components/status-bar/accounts/provider-icons'
import type { TerminalAgent } from '../../../../../shared/agent-status/identity/terminal-agent'
import {
  AgentLetterIcon,
  AiderIcon,
  CopilotIcon,
  GrokIcon,
  KiloIcon,
  OmpIcon,
  OpenCodeIcon,
  PiIcon
} from './agent-icon-glyphs'
import { AGENT_FAVICON_ASSETS } from './agent-favicon-assets'
import { AnimeAgentAvatar } from '@/components/anime/AnimeAgentAvatar'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import { animeAvatarIdForAgent } from '@/assets/anime/anime-assets'
import { animeExpressionUrl, type AnimeExpression } from '@/assets/anime/anime-expressions'

// Below this size a corner badge is illegible, so generic avatars drop the brand badge.
const ANIME_BADGE_MIN_SIZE = 18

export function AgentIcon({
  agent,
  size = 14,
  className,
  monochrome = false,
  variant = 'auto',
  expression
}: {
  agent: TerminalAgent | null | undefined
  size?: number
  className?: string
  monochrome?: boolean
  /** 'auto' follows the Anime decorations setting; 'brand' always paints the agent's own icon. */
  variant?: 'auto' | 'brand' | 'anime'
  /** The anime avatar wears this expression when its sprite exists (a static swap; no animation). */
  expression?: AnimeExpression
}): React.JSX.Element {
  const animeEnabled = useAnimeDecorations()
  const generic = agent ? animeAvatarIdForAgent(agent) === 'avatar-default' : true
  // Auto swaps in anime art only for agents that have their own; the rest keep their brand logo at every size.
  if (agent && (variant === 'anime' || (variant === 'auto' && animeEnabled && !generic))) {
    const expressionUrl = expression
      ? animeExpressionUrl(animeAvatarIdForAgent(agent), expression)
      : undefined
    if (expressionUrl) {
      return (
        <img
          src={expressionUrl}
          width={size}
          height={size}
          alt=""
          aria-hidden
          draggable={false}
          decoding="async"
          data-anime-expression={expression}
          className={cn(
            'shrink-0 rounded-full object-cover ring-1 ring-foreground/10',
            monochrome && 'grayscale opacity-75',
            className
          )}
        />
      )
    }
    return (
      <AnimeAgentAvatar
        agent={agent}
        size={size}
        className={className}
        monochrome={monochrome}
        badge={
          generic && size >= ANIME_BADGE_MIN_SIZE ? (
            <AgentIcon agent={agent} size={Math.round(size * 0.45)} variant="brand" />
          ) : undefined
        }
      />
    )
  }
  const mutedClass = monochrome ? cn('grayscale opacity-75', className) : className
  // Unknown identity gets a neutral glyph so Codex panes cannot briefly display Claude’s icon before hooks arrive.
  if (!agent) {
    return <AgentLetterIcon letter="?" size={size} className={className} />
  }
  if (agent === 'claude' || agent === 'claude-agent-teams') {
    return <ClaudeIcon size={size} className={className} monochrome={monochrome} />
  }
  if (agent === 'codex') {
    return <OpenAIIcon size={size} className={className} />
  }
  if (agent === 'droid') {
    return <DroidIcon size={size} className={mutedClass} />
  }
  if (agent === 'pi') {
    return <PiIcon size={size} className={className} />
  }
  if (agent === 'omp') {
    return <OmpIcon size={size} className={className} monochrome={monochrome} />
  }
  if (agent === 'aider') {
    return <AiderIcon size={size} className={className} />
  }
  if (agent === 'kilo') {
    return <KiloIcon size={size} className={mutedClass} />
  }
  if (agent === 'copilot') {
    return <CopilotIcon size={size} className={className} />
  }
  if (agent === 'grok') {
    return <GrokIcon size={size} className={className} />
  }
  if (agent === 'opencode' || agent === 'opencode2') {
    return <OpenCodeIcon size={size} className={className} />
  }
  const catalogEntry = getAgentCatalog().find((a) => a.id === agent)
  // Prefer bundled favicons for offline use and regions where Google’s service is unreachable (#8451).
  const iconAgent = agent === 'dsb' ? 'dsh' : agent
  const bundledFaviconUrl = AGENT_FAVICON_ASSETS[iconAgent]
  // Resolve src once so empty iconUrl cannot pass a truthy fallback guard yet render src="".
  const iconSrc = catalogEntry?.iconUrl ?? bundledFaviconUrl
  if (iconSrc) {
    return (
      <img
        src={iconSrc}
        width={size}
        height={size}
        className={mutedClass}
        alt=""
        aria-hidden
        style={{ borderRadius: 2 }}
      />
    )
  }
  if (catalogEntry?.faviconDomain) {
    // Use Google’s favicon service only when no SVG or bundled favicon exists, as in the README badges.
    return (
      <img
        src={`https://www.google.com/s2/favicons?domain=${catalogEntry.faviconDomain}&sz=64`}
        width={size}
        height={size}
        className={mutedClass}
        alt=""
        aria-hidden
        style={{ borderRadius: 2 }}
      />
    )
  }
  return (
    <AgentLetterIcon
      letter={getAgentLabel(agent).charAt(0).toUpperCase()}
      size={size}
      className={className}
    />
  )
}
