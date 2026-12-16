import { useAppStore } from '@/store'
import {
  normalizeMainCharacter,
  type MainCharacterId
} from '../../../../shared/settings/main-character-settings'

/** The chosen 主角色, normalized (Artoria until settings load). */
export function useMainCharacter(): MainCharacterId {
  return useAppStore((s) => normalizeMainCharacter(s.settings?.mainCharacter))
}
