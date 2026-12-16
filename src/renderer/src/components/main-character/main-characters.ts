import artoriaPortrait from '@/assets/brand/artoria-portrait.webp'
import artoriaPortraitLoop from '@/assets/brand/artoria-portrait-loop.webm'
import { animeAssetUrl, type AnimeAvatarId } from '@/assets/anime/anime-assets'
import {
  MAIN_CHARACTER_IDS,
  type MainCharacterId
} from '../../../../shared/settings/main-character-settings'

export { useMainCharacter } from './use-main-character'

export type MainCharacter = {
  id: MainCharacterId
  /** A proper name, the same in every language. */
  name: string
  /** Head-and-shoulders art: Artoria's painted portrait, an agent's transparent bust. */
  portrait: string
  /** Artoria's portrait has a short loop; the agents have none. */
  portraitVideo?: string
  /** True when the portrait is a transparent cutout that sits on the dome sill. */
  cutout: boolean
  /** The avatar key for agent rows: 'default' (Artoria's face) or the agent's own. */
  agentKey: string
  avatar: AnimeAvatarId
}

const NAMES: Record<MainCharacterId, string> = {
  artoria: 'Artoria',
  claude: 'Claude',
  gpt: 'GPT',
  gemini: 'Gemini',
  grok: 'Grok',
  kimi: 'Kimi',
  deepseek: 'DeepSeek'
}

function character(id: MainCharacterId): MainCharacter {
  if (id === 'artoria') {
    return {
      id,
      name: NAMES[id],
      portrait: artoriaPortrait,
      portraitVideo: artoriaPortraitLoop,
      cutout: false,
      agentKey: 'default',
      avatar: 'avatar-artoria'
    }
  }
  return {
    id,
    name: NAMES[id],
    portrait: animeAssetUrl(`bust-${id}`) ?? '',
    cutout: true,
    agentKey: id,
    avatar: `avatar-${id}`
  }
}

/** Picker order: Artoria, then the agents. */
export const MAIN_CHARACTERS: readonly MainCharacter[] = MAIN_CHARACTER_IDS.map(character)

const BY_ID = new Map(MAIN_CHARACTERS.map((entry) => [entry.id, entry]))

export function mainCharacterArt(id: MainCharacterId): MainCharacter {
  return BY_ID.get(id) ?? MAIN_CHARACTERS[0]
}
