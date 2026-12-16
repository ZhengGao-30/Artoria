import { useEffect } from 'react'
import { useAppStore } from '../../store/index'
import { isBuiltInAgentModeId } from '../../../../shared/agent-modes/agent-mode-ids'
import {
  DEFAULT_MAIN_CHARACTER,
  normalizeMainCharacter
} from '../../../../shared/settings/main-character-settings'

/** Writes data-main-character and data-bay on <html>; every window that paints the theme calls it. */
export function useDocumentAccentAttributes(): void {
  const activeModeId = useAppStore((s) => s.settings?.agentModes?.activeModeId)
  const mainCharacter = useAppStore((s) => normalizeMainCharacter(s.settings?.mainCharacter))

  // Bays carry no colour any more; the attribute stays for scoping and tests.
  useEffect(() => {
    const root = document.documentElement
    if (activeModeId && isBuiltInAgentModeId(activeModeId)) {
      root.setAttribute('data-bay', activeModeId)
    } else {
      root.removeAttribute('data-bay')
    }
  }, [activeModeId])

  // Artoria is the token default, so she writes no attribute.
  useEffect(() => {
    const root = document.documentElement
    if (mainCharacter === DEFAULT_MAIN_CHARACTER) {
      root.removeAttribute('data-main-character')
    } else {
      root.setAttribute('data-main-character', mainCharacter)
    }
  }, [mainCharacter])
}
