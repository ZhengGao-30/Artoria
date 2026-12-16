import os from 'node:os'
import { describe, expect, it } from 'vitest'
import { getDefaultPersistedState } from '../../../../shared/orca-profiles/constants'
import type { PersistedState } from '../../../../shared/orca-profiles/persisted-state-types'
import { normalizeLoadedGlobalSettings } from './normalize-loaded-global-settings'
import { prepareLoadedProfileSettings } from './prepare-loaded-profile-settings'
import { prepareLoadedTerminalSettings } from './prepare-loaded-terminal-settings'

describe('loading a v1 appearance profile', () => {
  it('maps the retired accent onto mainCharacter and drops accentColor and modeTint', () => {
    const base = getDefaultPersistedState(os.homedir())
    const settings = { ...base.settings, accentColor: 'rose', modeTint: false }
    // A v1 profile never stored mainCharacter.
    Reflect.deleteProperty(settings, 'mainCharacter')
    const parsed: PersistedState = { ...base, settings }
    const terminal = prepareLoadedTerminalSettings(parsed, () => {})
    const profile = prepareLoadedProfileSettings(parsed, terminal.defaults, () => {})
    const loaded = normalizeLoadedGlobalSettings(parsed, terminal, profile)

    expect(loaded.mainCharacter).toBe('gemini')
    expect('accentColor' in loaded).toBe(false)
    expect('modeTint' in loaded).toBe(false)
  })
})
