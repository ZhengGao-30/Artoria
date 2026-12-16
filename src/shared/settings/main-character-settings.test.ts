import { describe, expect, it } from 'vitest'
import { normalizeMainCharacter } from './main-character-settings'

describe('normalizeMainCharacter', () => {
  it('migrates v1 accents, rejects junk and lets a stored main character win', () => {
    const cases: [unknown, unknown, string][] = [
      [undefined, 'gold', 'artoria'],
      [undefined, 'lilac', 'artoria'],
      [undefined, 'rose', 'gemini'],
      [undefined, 'jade', 'kimi'],
      [undefined, 'blue', 'artoria'],
      [undefined, 'toString', 'artoria'],
      [undefined, undefined, 'artoria'],
      ['nobody', 7, 'artoria'],
      ['deepseek', 'rose', 'deepseek'],
      ['claude', undefined, 'claude']
    ]
    expect(cases.map(([value, legacy]) => normalizeMainCharacter(value, legacy))).toEqual(
      cases.map(([, , expected]) => expected)
    )
  })
})
