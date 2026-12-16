import { describe, expect, it } from 'vitest'
import { migrateForkShellLayout } from './fork-shell-layout'

describe('migrateForkShellLayout', () => {
  it('moves an unmarked profile onto the new shell once, then keeps the choices made after it', () => {
    const migrated = migrateForkShellLayout({
      experimentalAppRail: true,
      experimentalActivityCenter: true,
      showStatusBar: true,
      appFontFamily: 'Geist',
      terminalThemeDark: 'Ghostty Default Style Dark'
    })
    expect(migrated).toEqual({
      experimentalAppRail: false,
      experimentalActivityCenter: false,
      showStatusBar: false,
      showPluginsButton: true,
      appFontFamily: 'Google Sans Flex',
      terminalThemeDark: 'Artoria Night',
      terminalThemeLight: 'Artoria Dawn',
      forkShellLayoutVersion: 3
    })

    const later = migrateForkShellLayout({
      ...migrated,
      experimentalAppRail: true,
      showStatusBar: true,
      appFontFamily: 'Geist',
      terminalThemeDark: 'Ghostty Default Style Dark',
      terminalThemeLight: 'Builtin Tango Light'
    })
    expect(later).toEqual({ showStatusBar: true, forkShellLayoutVersion: 3 })
  })

  it('runs only the new step on a version-1 profile and never replaces a picked terminal theme', () => {
    expect(
      migrateForkShellLayout({
        forkShellLayoutVersion: 1,
        experimentalAppRail: true,
        terminalThemeDark: 'Dracula',
        terminalThemeLight: 'Solarized Light'
      })
    ).toEqual({ showStatusBar: false, forkShellLayoutVersion: 3 })
    expect(
      migrateForkShellLayout({
        forkShellLayoutVersion: 1,
        terminalThemeDark: 'Ghostty Default Style Dark'
      }).terminalThemeDark
    ).toBe('Artoria Night')
  })

  it('moves a terminal theme saved as AgentLab Night to Artoria Night on any version', () => {
    for (const version of [undefined, 1, 2, 3]) {
      const migrated = migrateForkShellLayout({
        forkShellLayoutVersion: version,
        terminalThemeDark: 'AgentLab Night',
        terminalThemeLight: 'AgentLab Night'
      })
      expect([migrated.terminalThemeDark, migrated.terminalThemeLight]).toEqual([
        'Artoria Night',
        'Artoria Night'
      ])
    }
    expect(
      migrateForkShellLayout({ forkShellLayoutVersion: 3, terminalThemeDark: 'Dracula' })
    ).toEqual({ showStatusBar: false, forkShellLayoutVersion: 3 })
  })

  it('moves an untouched upstream light terminal theme to Artoria Dawn once, never a picked one', () => {
    for (const light of [undefined, 'Builtin Tango Light']) {
      expect(
        migrateForkShellLayout({ forkShellLayoutVersion: 2, terminalThemeLight: light })
          .terminalThemeLight
      ).toBe('Artoria Dawn')
    }
    expect(
      migrateForkShellLayout({ forkShellLayoutVersion: 2, terminalThemeLight: 'Solarized Light' })
        .terminalThemeLight
    ).toBeUndefined()
    // After step 3, choosing Tango Light again is a real choice and is kept.
    expect(
      migrateForkShellLayout({
        forkShellLayoutVersion: 3,
        terminalThemeLight: 'Builtin Tango Light'
      }).terminalThemeLight
    ).toBeUndefined()
  })

  it('keeps a custom font on the first migration', () => {
    expect(migrateForkShellLayout({ appFontFamily: 'Fira Sans' }).appFontFamily).toBeUndefined()
  })
})
