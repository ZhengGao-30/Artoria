import './sky-bar.css'
import type React from 'react'
import logoMark from '@/assets/brand/app-logo-mark.webp'
import { useAppStore } from '@/store/index'
import { GlassSurface } from '@/components/ui/glass-surface'
import { useTranslate } from '@/i18n/use-translate'
import { brandAppName } from '../../../../shared/brand/brand-config'
import { hasCustomTitleBar, hasMacTrafficLights } from './app-window-chrome'
import { useTitlebarLogoTilt } from './use-titlebar-logo-tilt'
import { SkyBarBaySwitch } from './SkyBarBaySwitch'
import { SkyBarNav } from './SkyBarNav'
import { SkyBarTools } from './SkyBarTools'
import { useWindowControlsOverlay } from './use-window-controls-overlay'

/**
 * 天穹栏: the one title row of the shell, in the bar glass tier. It is the window's drag region (controls opt out);
 * macOS traffic lights keep their pad, Windows/Linux window controls keep `--window-controls-width` free at the right.
 */
export function SkyBar(): React.JSX.Element {
  const nativeOverlay = useWindowControlsOverlay().active
  const t = useTranslate()
  const isFullScreen = useAppStore((s) => s.isFullScreen)
  const logoTilt = useTitlebarLogoTilt()
  const name = brandAppName()
  // One refracting layer at a time: a dialog or the palette takes the refraction while it is open.
  const overlayOpen = useAppStore((s) => s.activeModal !== 'none')
  return (
    <GlassSurface
      as="header"
      tier="bar"
      refract={!overlayOpen}
      data-sky-bar=""
      aria-label={t('artoria.wp2.skyBar.label', 'Title bar')}
    >
      {nativeOverlay ? (
        <>
          <span data-sky-wco-band="leading" aria-hidden />
          <span data-sky-wco-band="trailing" aria-hidden />
        </>
      ) : null}
      {hasMacTrafficLights && !isFullScreen ? <span data-sky-traffic-pad="" aria-hidden /> : null}
      <button
        type="button"
        className="sky-brand titlebar-app-menu-button"
        aria-label={hasCustomTitleBar ? t('auto.App.8b0b8eb54f', 'Application menu') : name}
        // Windows/Linux hide the native menu bar; the brand opens it, as the old logo did.
        onClick={hasCustomTitleBar ? () => window.api.ui.popupMenu() : undefined}
        tabIndex={hasCustomTitleBar ? 0 : -1}
      >
        <img
          src={logoMark}
          alt=""
          aria-hidden
          className="titlebar-logo"
          data-logo-tilt={logoTilt ? '' : undefined}
        />
        <span className="sky-wordmark art-wordmark">{name}</span>
      </button>
      <SkyBarBaySwitch />
      <SkyBarNav />
      <SkyBarTools />
    </GlassSurface>
  )
}
