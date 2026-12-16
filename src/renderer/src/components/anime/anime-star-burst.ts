const STAR_PATH = 'M5 0 6.2 3.8 10 5 6.2 6.2 5 10 3.8 6.2 0 5 3.8 3.8Z'
// Artoria's ramp, for a root without the --mc-* tokens.
const FALLBACK: Record<string, string> = {
  '--mc-200': '#e1caff',
  '--mc-300': '#d1a8ff',
  '--mc-400': '#bc88f4',
  '--mc-500': '#a46edb',
  '--mc-600': '#8b57be',
  '--mc-700': '#71449d'
}

/** Burst colours from the main character's ramp: light steps and white in Night, the text-grade steps
 *  in Dawn so the stars read on paper. */
export function animeBurstColors(): string[] {
  const root = document.documentElement
  const style = getComputedStyle(root)
  const read = (token: string): string => style.getPropertyValue(token).trim() || FALLBACK[token]
  return root.classList.contains('dark')
    ? [read('--mc-200'), read('--mc-300'), read('--mc-400'), '#ffffff']
    : [read('--mc-400'), read('--mc-500'), read('--mc-600'), read('--mc-700')]
}

/** A one-shot burst of tiny four-point stars around a viewport point. Composited transforms only;
 *  the nodes remove themselves when their animation ends. */
export function animeStarBurst(
  x: number,
  y: number,
  { count = 10, radius = 30 }: { count?: number; radius?: number } = {}
): void {
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:0;height:0;pointer-events:none;z-index:2147483000`
  const turn = Math.random() * Math.PI * 2
  const colors = animeBurstColors()
  let pending = count
  for (let index = 0; index < count; index++) {
    const angle = turn + (index / count) * Math.PI * 2
    const distance = radius * (0.75 + Math.random() * 0.45)
    const size = 7 + Math.round(Math.random() * 4)
    const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    star.setAttribute('viewBox', '0 0 10 10')
    star.setAttribute('width', String(size))
    star.setAttribute('height', String(size))
    star.style.cssText = `position:absolute;left:${-size / 2}px;top:${-size / 2}px;fill:${colors[index % colors.length]}`
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', STAR_PATH)
    star.append(path)
    host.append(star)
    const dx = Math.cos(angle) * distance
    const dy = Math.sin(angle) * distance
    star
      .animate(
        [
          { transform: 'translate(0, 0) scale(0.4) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(${dx}px, ${dy}px) scale(1) rotate(90deg)`,
            opacity: 1,
            offset: 0.6
          },
          {
            transform: `translate(${dx * 1.15}px, ${dy * 1.15}px) scale(0.2) rotate(140deg)`,
            opacity: 0
          }
        ],
        { duration: 520 + Math.random() * 160, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
      )
      .finished.catch(() => undefined)
      .finally(() => {
        pending -= 1
        if (pending === 0) {
          host.remove()
        }
      })
  }
  document.body.append(host)
}

const lastBurstAt = new WeakMap<Element, number>()
/** One send is one burst, however many renders report it. */
const BURST_COOLDOWN_MS = 1500

/** The star burst from an element's center, with a one-beat squish on the element itself. */
export function animeStarBurstFrom(element: Element): void {
  if (document.documentElement.hasAttribute('data-reduce-effects')) {
    return
  }
  const box = element.getBoundingClientRect()
  const now = performance.now()
  if (box.width === 0 || now - (lastBurstAt.get(element) ?? -Infinity) < BURST_COOLDOWN_MS) {
    return
  }
  lastBurstAt.set(element, now)
  animeStarBurst(box.left + box.width / 2, box.top + box.height / 2)
  element.removeAttribute('data-anime-squish')
  // Restart the squish keyframes even when a second send lands mid-animation.
  if (element instanceof HTMLElement) {
    void element.offsetWidth
  }
  element.setAttribute('data-anime-squish', '')
  setTimeout(() => element.removeAttribute('data-anime-squish'), 360)
}
