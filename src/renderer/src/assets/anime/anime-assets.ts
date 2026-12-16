import type { TerminalAgent } from '../../../../shared/agent-status/identity/terminal-agent'

// Keep in sync with ASSET_SIZES in config/scripts/assets/anime/import-anime-assets.mjs.
export const ANIME_ASSET_IDS = [
  'mascot-claude',
  'mascot-gpt',
  'mascot-gemini',
  'mascot-grok',
  'mascot-deepseek',
  'mascot-kimi',
  'mascot-app',
  'mode-research',
  'mode-engineering',
  'mode-research-icon',
  'mode-engineering-icon',
  'avatar-claude',
  'avatar-gpt',
  'avatar-gemini',
  'avatar-grok',
  'avatar-deepseek',
  'avatar-kimi',
  'avatar-default',
  'avatar-artoria',
  'empty-state',
  'bust-app',
  'bust-artoria',
  'bust-claude',
  'bust-gpt',
  'bust-gemini',
  'bust-grok',
  'bust-deepseek',
  'bust-kimi',
  'bust-mode-research',
  'bust-mode-engineering'
] as const

export type AnimeAssetId = (typeof ANIME_ASSET_IDS)[number]
export type AnimeAvatarId = Extract<AnimeAssetId, `avatar-${string}`>
export type AnimeMascotId = Extract<AnimeAssetId, `mascot-${string}` | `mode-${string}`>
export type AnimeModeIconId = Extract<AnimeAssetId, `mode-${string}-icon`>
export type AnimeBustId = Extract<AnimeAssetId, `bust-${string}`>

// Why a glob: the import script swaps a placeholder .svg for a .webp/.png without a code change.
const FILES = import.meta.glob<string>('./*.{webp,png,svg}', {
  eager: true,
  query: '?url',
  import: 'default'
})

const EXTENSION_RANK = ['webp', 'png', 'svg']

// The app's own face is Artoria; the retired white/blue girl's avatar-default file stays on disk unused.
const FILE_FOR_ID: Partial<Record<AnimeAssetId, AnimeAssetId>> = {
  'avatar-default': 'avatar-artoria'
}

function resolveUrls(): Record<AnimeAssetId, string> {
  const urls: Partial<Record<AnimeAssetId, string>> = {}
  for (const id of ANIME_ASSET_IDS) {
    const file = FILE_FOR_ID[id] ?? id
    for (const ext of EXTENSION_RANK) {
      const url = FILES[`./${file}.${ext}`]
      if (url) {
        urls[id] = url
        break
      }
    }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the import script writes a file (art or placeholder) for every id.
  return urls as Record<AnimeAssetId, string>
}

export const ANIME_ASSET_URLS = resolveUrls()

export function animeAssetUrl(id: AnimeAssetId): string | undefined {
  return ANIME_ASSET_URLS[id]
}

const AVATAR_FOR_AGENT: Partial<Record<TerminalAgent, AnimeAvatarId>> = {
  claude: 'avatar-claude',
  'claude-agent-teams': 'avatar-claude',
  codex: 'avatar-gpt',
  gemini: 'avatar-gemini',
  antigravity: 'avatar-gemini',
  grok: 'avatar-grok',
  dsh: 'avatar-deepseek',
  dsb: 'avatar-deepseek',
  reasonix: 'avatar-deepseek',
  kimi: 'avatar-kimi'
}

export function animeAvatarIdForAgent(agent: TerminalAgent | null | undefined): AnimeAvatarId {
  return (agent && AVATAR_FOR_AGENT[agent]) || 'avatar-default'
}

const MASCOT_FOR_AVATAR: Record<AnimeAvatarId, AnimeMascotId> = {
  'avatar-claude': 'mascot-claude',
  'avatar-gpt': 'mascot-gpt',
  'avatar-gemini': 'mascot-gemini',
  'avatar-grok': 'mascot-grok',
  'avatar-deepseek': 'mascot-deepseek',
  'avatar-kimi': 'mascot-kimi',
  'avatar-default': 'mascot-app',
  'avatar-artoria': 'mascot-app'
}

export function animeMascotIdForAgent(agent: TerminalAgent | null | undefined): AnimeMascotId {
  return MASCOT_FOR_AVATAR[animeAvatarIdForAgent(agent)]
}

/** The full-body mascot for any agent id string; unknown or absent agents get the app's conductor girl. */
export function animeMascotIdForAgentName(agent: string | null | undefined): AnimeMascotId {
  const avatar = agent && Object.hasOwn(AVATAR_FOR_AGENT, agent) ? agent : null
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: own-key check above.
  return animeMascotIdForAgent(avatar as TerminalAgent | null)
}

const BUST_FOR_AVATAR: Record<AnimeAvatarId, AnimeBustId> = {
  'avatar-claude': 'bust-claude',
  'avatar-gpt': 'bust-gpt',
  'avatar-gemini': 'bust-gemini',
  'avatar-grok': 'bust-grok',
  'avatar-deepseek': 'bust-deepseek',
  'avatar-kimi': 'bust-kimi',
  'avatar-default': 'bust-artoria',
  'avatar-artoria': 'bust-artoria'
}

/** The agent's own greeting bust; the bust-mode-* art belongs to the bay surfaces. */
export function animeBustIdFor(agent: string | null | undefined): AnimeBustId {
  const known = agent && Object.hasOwn(AVATAR_FOR_AGENT, agent) ? agent : null
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: own-key check above.
  return BUST_FOR_AVATAR[animeAvatarIdForAgent(known as TerminalAgent | null)]
}

/** The chibi avatar for any agent id string; unknown or absent agents get the default avatar. */
export function animeAvatarIdForAgentName(agent: string | null | undefined): AnimeAvatarId {
  const known = agent && Object.hasOwn(AVATAR_FOR_AGENT, agent) ? agent : null
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: own-key check above.
  return animeAvatarIdForAgent(known as TerminalAgent | null)
}
