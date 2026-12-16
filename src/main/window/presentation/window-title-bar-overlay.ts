import type { BrowserWindowConstructorOptions, TitleBarOverlayOptions } from 'electron'
import { SKY_BAR_CSS_HEIGHT } from '../../../shared/ui-chrome/sky-bar-height'

export const TITLEBAR_CSS_HEIGHT = SKY_BAR_CSS_HEIGHT

type NativeTitleBarOptions = Pick<
  BrowserWindowConstructorOptions,
  'titleBarStyle' | 'titleBarOverlay' | 'frame'
>

/**
 * Windows uses Electron's Window Controls Overlay so the native maximize button exposes Snap Layouts.
 * Linux uses it so the buttons follow the desktop's configured layout and side; tiling mode keeps its close-only renderer control.
 */
export function usesNativeTitleBarOverlay(
  platform: NodeJS.Platform,
  linuxTilingWindowMode: boolean
): boolean {
  return platform === 'win32' || (platform === 'linux' && !linuxTilingWindowMode)
}

/** Native WCO cannot read CSS variables; mirror the neutral app bg (--art-sky-1) and text 1 from main.css. */
export function titleBarOverlayOptions(dark: boolean, zoomFactor: number): TitleBarOverlayOptions {
  return {
    color: dark ? '#101010' : '#f3f3f3',
    symbolColor: dark ? '#f2f2f2' : '#141414',
    height: Math.max(1, Math.round(TITLEBAR_CSS_HEIGHT * zoomFactor))
  }
}

/** Creation-time chrome: macOS keeps inset traffic lights; Windows/Linux hide the OS titlebar so it does not double up. */
export function nativeTitleBarOptions(
  platform: NodeJS.Platform,
  dark: boolean,
  linuxTilingWindowMode: boolean
): NativeTitleBarOptions {
  if (platform === 'darwin') {
    return { titleBarStyle: 'hiddenInset' }
  }
  if (usesNativeTitleBarOverlay(platform, linuxTilingWindowMode)) {
    return { titleBarStyle: 'hidden', titleBarOverlay: titleBarOverlayOptions(dark, 1) }
  }
  // Linux tiling mode: hidden titleBarStyle needs an overlay, so drop the frame and let the renderer draw close.
  return { frame: false }
}
