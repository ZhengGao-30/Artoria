import type { GlobalSettings } from './global-settings-types'
import {
  DEFAULT_APP_FONT_FAMILY,
  LEGACY_DEFAULT_APP_FONT_FAMILY
} from '../app-lifecycle/appearance/app-font-family'
import {
  ARTORIA_DAWN_TERMINAL_THEME,
  ARTORIA_NIGHT_TERMINAL_THEME,
  LEGACY_AGENTLAB_NIGHT_TERMINAL_THEME,
  UPSTREAM_DEFAULT_TERMINAL_THEME_DARK,
  UPSTREAM_DEFAULT_TERMINAL_THEME_LIGHT
} from '../terminal-themes/agentlab-terminal-themes'

export const FORK_SHELL_LAYOUT_VERSION = 3

type ShellLayoutSettings = Pick<
  GlobalSettings,
  | 'experimentalAppRail'
  | 'experimentalActivityCenter'
  | 'showStatusBar'
  | 'appFontFamily'
  | 'forkShellLayoutVersion'
  | 'showPluginsButton'
  | 'terminalThemeDark'
  | 'terminalThemeLight'
>

/**
 * Moves a profile saved before the Antigravity-style shell onto it, one step per version, each step once:
 * 1. the sidebar replaces the icon rail, the status bar hides, Plugins joins the nav rows, and an untouched upstream
 *    font default follows the new one;
 * 2. an untouched upstream dark terminal theme follows the panel-matched Artoria Night;
 * 3. an untouched upstream light terminal theme follows Artoria Dawn.
 * Later choices are kept. A terminal theme saved under the pre-rename name "AgentLab Night" moves to
 * "Artoria Night" on every load, since profile transfers and imports can bring the old name back.
 */
export function migrateForkShellLayout(
  stored: Partial<ShellLayoutSettings> | undefined
): Partial<ShellLayoutSettings> {
  const version = stored?.forkShellLayoutVersion ?? 0
  const patch: Partial<ShellLayoutSettings> = { showStatusBar: stored?.showStatusBar === true }
  if (version < 1) {
    Object.assign(patch, {
      experimentalAppRail: false,
      experimentalActivityCenter: false,
      showStatusBar: false,
      showPluginsButton: true
    })
    if (
      stored?.appFontFamily === undefined ||
      stored.appFontFamily.trim() === LEGACY_DEFAULT_APP_FONT_FAMILY
    ) {
      patch.appFontFamily = DEFAULT_APP_FONT_FAMILY
    }
  }
  if (version < 2) {
    const dark = stored?.terminalThemeDark
    if (dark === undefined || dark === UPSTREAM_DEFAULT_TERMINAL_THEME_DARK) {
      patch.terminalThemeDark = ARTORIA_NIGHT_TERMINAL_THEME
    }
  }
  if (version < 3) {
    const light = stored?.terminalThemeLight
    if (light === undefined || light === UPSTREAM_DEFAULT_TERMINAL_THEME_LIGHT) {
      patch.terminalThemeLight = ARTORIA_DAWN_TERMINAL_THEME
    }
  }
  for (const key of ['terminalThemeDark', 'terminalThemeLight'] as const) {
    if (stored?.[key] === LEGACY_AGENTLAB_NIGHT_TERMINAL_THEME) {
      patch[key] = ARTORIA_NIGHT_TERMINAL_THEME
    }
  }
  patch.forkShellLayoutVersion = Math.max(version, FORK_SHELL_LAYOUT_VERSION)
  return patch
}
