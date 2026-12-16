import type React from 'react'
import { animeAssetUrl, animeAvatarIdForAgentName } from '@/assets/anime/anime-assets'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import { cn } from '@/lib/class-names'
import { AGENT_MODE_SELECTABLE_AGENTS } from '../../../../../shared/agent-modes/agent-mode-presets'

// Agent CLI id → the knight's theme colour key (`data-agent`) and short name.
const KNIGHTS: Readonly<Record<string, { tone: string; name: string }>> = {
  claude: { tone: 'claude', name: 'Claude' },
  codex: { tone: 'codex', name: 'Codex' },
  gemini: { tone: 'gemini', name: 'Gemini' },
  antigravity: { tone: 'gemini', name: 'Antigravity' },
  grok: { tone: 'grok', name: 'Grok' },
  dsh: { tone: 'deepseek', name: 'DeepSeek' },
  dsb: { tone: 'deepseek', name: 'DeepSeek' },
  reasonix: { tone: 'deepseek', name: 'DeepSeek' },
  kimi: { tone: 'kimi', name: 'Kimi' }
}

export function agentModeKnight(agent: string): { tone: string | undefined; name: string } {
  const knight = Object.hasOwn(KNIGHTS, agent) ? KNIGHTS[agent] : undefined
  return {
    tone: knight?.tone,
    name:
      knight?.name ?? AGENT_MODE_SELECTABLE_AGENTS.find((item) => item.id === agent)?.label ?? agent
  }
}

/** Preset labels read "English (中文)"; the UI language picks which half leads. */
export function splitBilingualLabel(
  label: string,
  preferCjk: boolean
): { primary: string; secondary?: string } {
  const match = /^(.+?)\s*[(（]([^()（）]+)[)）]\s*$/.exec(label)
  if (!match) {
    return { primary: label }
  }
  const [, outside, inside] = match
  return preferCjk
    ? { primary: inside, secondary: outside }
    : { primary: outside, secondary: inside }
}

/** A knight's chibi avatar in her colour ring; a monogram while anime decorations are off. */
export function AgentModeKnightAvatar({
  agent,
  size = 26,
  className
}: {
  agent: string
  size?: number
  className?: string
}): React.JSX.Element {
  const decorations = useAnimeDecorations()
  const knight = agentModeKnight(agent)
  const src = decorations ? animeAssetUrl(animeAvatarIdForAgentName(agent)) : undefined
  return (
    <span
      aria-hidden
      data-agent={knight.tone}
      data-art-knight-avatar=""
      className={cn('relative inline-grid shrink-0 place-items-center rounded-full', className)}
      style={{ width: size, height: size }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          className="size-full rounded-full object-cover"
        />
      ) : (
        <span className="text-[11px] font-semibold">{knight.name.slice(0, 1)}</span>
      )}
    </span>
  )
}
