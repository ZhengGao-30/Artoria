import { motion } from 'motion/react'
import { memo, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { TAB_STRIP_RESIZE_IGNORE_ATTRIBUTE } from './tab-strip-content-resize-observers'

type PillBox = { left: number; top: number; width: number; height: number }

const NEW_TAB_MS = 320

/** The element's layout box in the scroller's content (the scroller is positioned), from offsets:
 *  transforms such as a tab mid-pop never skew it. Null while it is not laid out (display:none). */
function layoutBoxWithin(element: HTMLElement, scroller: HTMLElement): PillBox | null {
  let left = 0
  let top = 0
  let node: HTMLElement = element
  while (node !== scroller) {
    left += node.offsetLeft
    top += node.offsetTop
    const parent = node.offsetParent
    if (!(parent instanceof HTMLElement) || !scroller.contains(parent)) {
      return null
    }
    node = parent
  }
  return { left, top, width: element.offsetWidth, height: element.offsetHeight }
}

type PopTimers = Map<ReturnType<typeof setTimeout>, HTMLElement>

/** Marks a just-opened tab for its pop; the timer is owned by `timers`, which unmount clears. */
function popSlot(slot: HTMLElement, timers: PopTimers): void {
  slot.setAttribute('data-anime-tab-new', '')
  const timer = setTimeout(() => {
    timers.delete(timer)
    slot.removeAttribute('data-anime-tab-new')
  }, NEW_TAB_MS)
  timers.set(timer, slot)
}

const sameBox = (a: PillBox | null, b: PillBox): boolean =>
  a !== null && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height

/** One selection pill per strip that slides to the docked active slot (a FLIP transform, never a
 *  layout property), and a pop for tabs that just opened, noticed on every strip change. Off while
 *  motion is off, during a drag, and when the strip overflows, where the active tab keeps its own
 *  fill. A hidden strip (display:none) keeps the last box instead of collapsing it. */
export const TabStripActivePill = memo(function TabStripActivePill({
  scrollerRef,
  activeSlotId,
  disabled,
  subscribeToStripResize
}: {
  scrollerRef: RefObject<HTMLDivElement | null>
  /** The docked active slot: a client-hosted browser row when one is selected, else the active tab. */
  activeSlotId: string | null
  disabled: boolean
  subscribeToStripResize: (listener: () => void) => () => void
}): React.JSX.Element | null {
  const level = useAnimeMotion()
  const enabled = level !== 'off' && !disabled
  const [box, setBox] = useState<PillBox | null>(null)
  const knownSlots = useRef<Set<string> | null>(null)
  // Outlives effect re-runs: a new tab turns active at once, and its pop must still finish.
  const popTimers = useRef<PopTimers>(new Map())

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!enabled || !scroller) {
      scroller?.removeAttribute('data-anime-tab-pill')
      knownSlots.current = null
      setBox(null)
      return
    }
    const popOpenedSlots = (): void => {
      const slots = Array.from(scroller.querySelectorAll<HTMLElement>('[data-tab-strip-slot]'))
      const ids = new Set(slots.map((slot) => slot.dataset.tabStripSlot ?? ''))
      const previous = knownSlots.current
      knownSlots.current = ids
      const opened = previous
        ? slots.filter((slot) => !previous.has(slot.dataset.tabStripSlot ?? ''))
        : []
      if (opened.length === 0 || opened.length > 2) {
        return
      }
      for (const slot of opened) {
        popSlot(slot, popTimers.current)
      }
    }
    const measure = (): void => {
      if (scroller.clientWidth === 0) {
        return
      }
      popOpenedSlots()
      const tab = scroller.querySelector<HTMLElement>('[data-active-tab-dock] > *')
      if (!tab || scroller.scrollWidth > scroller.clientWidth + 1) {
        scroller.removeAttribute('data-anime-tab-pill')
        setBox(null)
        return
      }
      const next = tab.offsetWidth > 0 ? layoutBoxWithin(tab, scroller) : null
      if (!next) {
        return
      }
      scroller.setAttribute('data-anime-tab-pill', '')
      setBox((current) => (sameBox(current, next) ? current : next))
    }
    measure()
    return subscribeToStripResize(measure)
  }, [activeSlotId, enabled, scrollerRef, subscribeToStripResize])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const timers = popTimers.current
    return () => {
      scroller?.removeAttribute('data-anime-tab-pill')
      for (const [timer, slot] of timers) {
        clearTimeout(timer)
        slot.removeAttribute('data-anime-tab-new')
      }
      timers.clear()
    }
  }, [scrollerRef])

  if (!enabled || !box) {
    return null
  }
  return (
    <motion.div
      aria-hidden
      {...{ [TAB_STRIP_RESIZE_IGNORE_ATTRIBUTE]: '' }}
      layout
      layoutDependency={box}
      className="tab-strip-active-pill"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
    />
  )
})
