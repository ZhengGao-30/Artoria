import { DEFAULT_TERMINAL_THEMES } from './defaults'
import type { TerminalThemeMap } from './types'

const GHOSTTY_DARK = DEFAULT_TERMINAL_THEMES['Ghostty Default Style Dark']

export const ARTORIA_NIGHT_TERMINAL_THEME = 'Artoria Night'
/** The name this theme was saved under before the Artoria rename; loads move it to the new name. */
export const LEGACY_AGENTLAB_NIGHT_TERMINAL_THEME = 'AgentLab Night'
export const ARTORIA_DAWN_TERMINAL_THEME = 'Artoria Dawn'
/** The upstream dark default, which profiles that never picked a terminal theme still hold. */
export const UPSTREAM_DEFAULT_TERMINAL_THEME_DARK = 'Ghostty Default Style Dark'
/** The upstream light default, likewise. */
export const UPSTREAM_DEFAULT_TERMINAL_THEME_LIGHT = 'Builtin Tango Light'

/** The fork's built-in terminal looks: Night = Ghostty's palette on the Night reading surface; Dawn = white with
 *  ANSI colours at >= 4.5:1 on it. A static theme cannot follow the main character, so cursor and selection are neutral. */
export const ARTORIA_TERMINAL_THEMES: TerminalThemeMap = {
  [ARTORIA_NIGHT_TERMINAL_THEME]: {
    ...GHOSTTY_DARK,
    background: '#0a0a0a',
    foreground: '#f2f2f2',
    cursor: '#f2f2f2',
    cursorAccent: '#0a0a0a',
    selectionBackground: '#3a3a3a',
    selectionForeground: '#f2f2f2',
    black: '#060606',
    brightBlack: '#5c5c5c'
  },
  [ARTORIA_DAWN_TERMINAL_THEME]: {
    background: '#ffffff',
    foreground: '#141414',
    cursor: '#141414',
    cursorAccent: '#ffffff',
    selectionBackground: '#d4d4d4',
    selectionForeground: '#141414',
    black: '#141414',
    red: '#b3203f',
    green: '#1b7a48',
    yellow: '#8a5d00',
    blue: '#2f5ca8',
    magenta: '#9a2f86',
    cyan: '#0d6e75',
    white: '#3d3d3d',
    brightBlack: '#616161',
    brightRed: '#c22a45',
    brightGreen: '#2a6e3f',
    brightYellow: '#80590a',
    brightBlue: '#4148b8',
    brightMagenta: '#6a35a8',
    brightCyan: '#0f6470',
    brightWhite: '#141414'
  }
}
