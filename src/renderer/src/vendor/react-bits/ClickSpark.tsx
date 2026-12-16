// Re-implemented after React Bits' ClickSpark idea (see README.md); not upstream source.
import { useCallback, type ReactNode, type MouseEvent } from 'react'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { animeBurstColors } from '@/components/anime/anime-star-burst'

const STAR = 'M5 0 6.1 3.9 10 5 6.1 6.1 5 10 3.9 6.1 0 5 3.9 3.9Z'
const BURST_MS = 560

function burst(
  x: number,
  y: number,
  color: string | undefined,
  count: number,
  radius: number
): void {
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  // Body-level and above every portal so a dialog the click opens cannot blur or cover it.
  host.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:0;height:0;pointer-events:none;z-index:2147483000`
  document.body.append(host)
  const palette = animeBurstColors()
  let left = count
  for (let index = 0; index < count; index++) {
    const big = index % 2 === 0
    const size = big ? 12 : 8
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2 + Math.random() * 0.3
    const distance = radius * (big ? 1 : 0.72) * (0.9 + Math.random() * 0.2)
    const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    star.setAttribute('viewBox', '0 0 10 10')
    star.setAttribute('width', String(size))
    star.setAttribute('height', String(size))
    star.style.cssText = `position:absolute;left:${-size / 2}px;top:${-size / 2}px;fill:${color ?? palette[index % palette.length]}`
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', STAR)
    star.append(path)
    host.append(star)
    const dx = Math.cos(angle) * distance
    const dy = Math.sin(angle) * distance
    star
      .animate(
        [
          { transform: 'translate(0,0) scale(0.2)', opacity: 1 },
          {
            transform: `translate(${dx * 0.8}px,${dy * 0.8}px) scale(1) rotate(60deg)`,
            opacity: 1,
            offset: 0.55
          },
          { transform: `translate(${dx}px,${dy}px) scale(0) rotate(90deg)`, opacity: 0 }
        ],
        { duration: BURST_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      )
      .finished.catch(() => undefined)
      .finally(() => {
        left -= 1
        if (left === 0) {
          host.remove()
        }
      })
  }
}

/** Spawns a short star burst at the pointer on click, then removes it. Layout-neutral wrapper; a
 *  pass-through while anime motion is off. */
export function ClickSpark({
  color,
  count = 8,
  radius = 24,
  children
}: {
  color?: string
  count?: number
  radius?: number
  children: ReactNode
}): React.JSX.Element {
  const level = useAnimeMotion()
  const onClickCapture = useCallback(
    (event: MouseEvent<HTMLSpanElement>) => {
      // A burst is decoration, so only lively motion plays it.
      if (level !== 'lively') {
        return
      }
      if (event.detail > 0) {
        burst(event.clientX, event.clientY, color, count, radius)
        return
      }
      // Keyboard activation has no pointer position: burst from the activated control's center.
      const target = event.target instanceof Element ? event.target : null
      const rect = target?.getBoundingClientRect()
      if (rect && rect.width > 0) {
        burst(rect.left + rect.width / 2, rect.top + rect.height / 2, color, count, radius)
      }
    },
    [color, count, level, radius]
  )
  return (
    <span className="contents" onClickCapture={onClickCapture}>
      {children}
    </span>
  )
}
