import { describe, expect, it } from 'vitest'
import { buildAppFontFamily } from './app-font-family'

const LATIN = '"Google Sans Flex", "Google Sans", "Segoe UI Variable Text"'
const CJK = 'var(--app-cjk-font-family)'

describe('buildAppFontFamily', () => {
  it('leaves a keyword bare and lists each fallback the setting does not name', () => {
    expect(buildAppFontFamily('')).toBe(
      `${LATIN}, "Segoe UI", -apple-system, BlinkMacSystemFont, "Geist", ${CJK}, system-ui, sans-serif`
    )
    expect(buildAppFontFamily('segoe ui')).toBe(
      `"segoe ui", ${LATIN}, -apple-system, BlinkMacSystemFont, "Geist", ${CJK}, system-ui, sans-serif`
    )
    expect(buildAppFontFamily('system-ui')).toBe(
      `system-ui, ${LATIN}, "Segoe UI", -apple-system, BlinkMacSystemFont, "Geist", ${CJK}, sans-serif`
    )
  })
})
