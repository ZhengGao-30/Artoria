import { describe, expect, it } from 'vitest'
import {
  nativeTitleBarOptions,
  titleBarOverlayOptions,
  usesNativeTitleBarOverlay
} from './window-title-bar-overlay'

describe('nativeTitleBarOptions', () => {
  it('keeps inset traffic lights on macOS', () => {
    expect(nativeTitleBarOptions('darwin', false, false)).toEqual({ titleBarStyle: 'hiddenInset' })
  })

  it('uses the Window Controls Overlay on Windows for Snap Layouts', () => {
    expect(nativeTitleBarOptions('win32', true, false)).toEqual({
      titleBarStyle: 'hidden',
      titleBarOverlay: titleBarOverlayOptions(true, 1)
    })
    expect(usesNativeTitleBarOverlay('win32', false)).toBe(true)
  })

  it('uses the overlay on Linux so buttons follow the system button layout', () => {
    expect(nativeTitleBarOptions('linux', false, false)).toEqual({
      titleBarStyle: 'hidden',
      titleBarOverlay: titleBarOverlayOptions(false, 1)
    })
    expect(usesNativeTitleBarOverlay('linux', false)).toBe(true)
  })

  it('keeps Linux tiling mode frameless with renderer-drawn controls', () => {
    expect(nativeTitleBarOptions('linux', false, true)).toEqual({ frame: false })
    expect(usesNativeTitleBarOverlay('linux', true)).toBe(false)
  })
})

describe('titleBarOverlayOptions', () => {
  it('scales the overlay height with UI zoom', () => {
    const base = titleBarOverlayOptions(false, 1).height!
    expect(titleBarOverlayOptions(false, 1.5).height).toBe(Math.round(base * 1.5))
  })
})
