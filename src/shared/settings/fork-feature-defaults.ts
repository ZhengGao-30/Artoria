import type { GlobalSettings } from './global-settings-types'
import { accountRoutingDefaults } from './account-dispatch-settings'
import { FORK_SHELL_LAYOUT_VERSION } from './fork-shell-layout'
import { DEFAULT_MAIN_CHARACTER } from './main-character-settings'

/** The Antigravity-style shell is designed dark-first; light keeps the same structure. */
export const FORK_DEFAULT_THEME: GlobalSettings['theme'] = 'dark'

/** Defaults for settings this fork adds on top of upstream, kept apart so upstream merges stay small. */
export function forkFeatureDefaults(): Pick<
  GlobalSettings,
  | 'providerAccountOrder'
  | 'accountAutoDispatch'
  | 'accountDispatchPreferred'
  | 'animeDecorations'
  | 'animeMotion'
  | 'animeAmbient'
  | 'animeDeskPet'
  | 'launchSound'
  | 'mainCharacter'
  | 'agentModeProjectBindings'
  | 'showStatusBar'
  | 'forkShellLayoutVersion'
  | 'showPluginsButton'
> {
  return {
    ...accountRoutingDefaults(),
    animeDecorations: true,
    // Calm by default: gentle motion, no drifting stars or petals until asked for.
    animeMotion: 'subtle',
    animeAmbient: false,
    animeDeskPet: true,
    launchSound: true,
    mainCharacter: DEFAULT_MAIN_CHARACTER,
    // Absent agentModes means the built-in presets; no project starts bound to a mode.
    agentModeProjectBindings: {},
    showStatusBar: false,
    // Plugins is one of the sidebar's standing nav rows in this shell.
    showPluginsButton: true,
    forkShellLayoutVersion: FORK_SHELL_LAYOUT_VERSION
  }
}
