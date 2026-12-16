import type React from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '../../ui/button'
import { BreadcrumbButton } from '../../ui/breadcrumb-button'
import type { SettingsNavGroup } from '../navigation/settings-navigation-types'
import { settingsDrawerTintStyle } from '../navigation/SettingsDrawer'
import { SETTINGS_BAND_STUCK_HEIGHT } from '../navigation/settings-navigation-foundations'

type SettingsBandCrumb = { title: string; onSelect?: () => void }

type SettingsTitleBandProps = {
  drawer: Pick<SettingsNavGroup, 'title' | 'englishTitle' | 'tint'> | null
  title: string
  description?: string
  /** Pages between the drawer and this one (Project Settings, a page that holds a sub-page). */
  crumbs?: readonly SettingsBandCrumb[]
  hostPicker?: React.ReactNode
  /** The page scroller the band sticks in; anchors and the collapsed state follow it. */
  scrollElement: HTMLElement | null
  /** Changes when the page does, so anchors are re-read. */
  pageKey: string
  onClose: () => void
}

const NO_CRUMBS: readonly SettingsBandCrumb[] = []

type BandAnchor = { key: string; title: string; element: HTMLElement }

// Group titles of the page body, in order; nested subsection headings are not anchors.
function readBandAnchors(root: HTMLElement): BandAnchor[] {
  return [
    ...root.querySelectorAll<HTMLElement>(
      '[data-settings-group] > [data-art-ledger-head] [data-settings-group-heading]'
    )
  ].flatMap((heading, index) => {
    const group = heading.closest<HTMLElement>('[data-settings-group]')
    const title = heading.textContent?.trim() ?? ''
    return group && title ? [{ key: `${index}:${title}`, title, element: group }] : []
  })
}

function scrollTopOf(element: HTMLElement, container: HTMLElement): number {
  return (
    element.getBoundingClientRect().top -
    container.getBoundingClientRect().top +
    container.scrollTop
  )
}

export function SettingsTitleBand({
  drawer,
  title,
  description,
  crumbs = NO_CRUMBS,
  hostPicker,
  scrollElement,
  pageKey,
  onClose
}: SettingsTitleBandProps): React.JSX.Element {
  const t = useTranslate()
  const bandRef = useRef<HTMLElement>(null)
  const [bandHeight, setBandHeight] = useState(138)
  const [stuck, setStuck] = useState(false)
  const [anchors, setAnchors] = useState<BandAnchor[]>([])
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null)

  useLayoutEffect(() => {
    const band = bandRef.current
    if (!band || typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(() => setBandHeight(band.offsetHeight))
    observer.observe(band)
    setBandHeight(band.offsetHeight)
    return () => observer.disconnect()
  }, [])

  // Lazy sections mount their groups after the band, so anchors follow the body's mutations.
  useEffect(() => {
    const body = scrollElement?.querySelector<HTMLElement>('[data-art-settings-body]')
    if (!body || typeof MutationObserver === 'undefined') {
      setAnchors([])
      return
    }
    let frame = 0
    const read = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = readBandAnchors(body)
        setAnchors((previous) =>
          previous.length === next.length &&
          previous.every((anchor, index) => anchor.element === next[index].element)
            ? previous
            : next
        )
      })
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(body, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [scrollElement, pageKey])

  useEffect(() => {
    if (!scrollElement) {
      return
    }
    const update = (): void => {
      const collapseAt = bandHeight - SETTINGS_BAND_STUCK_HEIGHT
      setStuck(scrollElement.scrollTop >= collapseAt - 1)
      const line = scrollElement.scrollTop + SETTINGS_BAND_STUCK_HEIGHT + 24
      let current: string | null = anchors[0]?.key ?? null
      for (const anchor of anchors) {
        if (scrollTopOf(anchor.element, scrollElement) <= line) {
          current = anchor.key
        }
      }
      setActiveAnchor(current)
    }
    update()
    scrollElement.addEventListener('scroll', update, { passive: true })
    return () => scrollElement.removeEventListener('scroll', update)
  }, [anchors, bandHeight, scrollElement])

  const jumpTo = (anchor: BandAnchor): void => {
    if (!scrollElement) {
      return
    }
    const top = scrollTopOf(anchor.element, scrollElement) - SETTINGS_BAND_STUCK_HEIGHT - 16
    scrollElement.scrollTo({ top: Math.max(0, top) })
    setActiveAnchor(anchor.key)
  }

  const closeButton = (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={onClose}
      data-art-band-close=""
      aria-label={t('settings.breadcrumb.close', 'Close settings')}
    >
      <X className="size-4" />
    </Button>
  )

  return (
    <header
      ref={bandRef}
      data-art-band=""
      data-stuck={stuck ? '' : undefined}
      style={{
        ...settingsDrawerTintStyle(drawer?.tint ?? 'var(--mc-text)'),
        top: SETTINGS_BAND_STUCK_HEIGHT - bandHeight
      }}
      className="sticky z-20"
    >
      <div data-art-band-text="">
        {/* Nested pages show the path back; a top-level page needs no eyebrow. */}
        {crumbs.length > 0 ? (
          <div data-art-band-label="">
            {crumbs.map((crumb, index) => (
              <span key={crumb.title} className="contents">
                {index > 0 ? <span aria-hidden>/</span> : null}
                {crumb.onSelect ? (
                  <BreadcrumbButton onClick={crumb.onSelect}>{crumb.title}</BreadcrumbButton>
                ) : (
                  <span>{crumb.title}</span>
                )}
              </span>
            ))}
          </div>
        ) : null}
        <h1 tabIndex={-1} data-art-band-title="">
          {title}
        </h1>
        {description ? <p>{description}</p> : null}
      </div>
      <div data-art-band-top-actions="">{closeButton}</div>
      <div data-art-band-row="">
        <span aria-hidden={!stuck} data-art-band-compact-title="">
          {title}
        </span>
        {anchors.length > 1 ? (
          <nav aria-label={t('artoria.wp4.band.anchors', 'On this page')} data-art-band-anchors="">
            {anchors.map((anchor) => (
              <button
                key={anchor.key}
                type="button"
                aria-current={activeAnchor === anchor.key ? 'location' : undefined}
                onClick={() => jumpTo(anchor)}
              >
                {anchor.title}
              </button>
            ))}
          </nav>
        ) : null}
        <div className="ml-auto flex min-w-0 items-center gap-2 self-center">
          {hostPicker ? <div className="min-w-0">{hostPicker}</div> : null}
          <div className={cn(!stuck && 'hidden')}>{closeButton}</div>
        </div>
      </div>
    </header>
  )
}
