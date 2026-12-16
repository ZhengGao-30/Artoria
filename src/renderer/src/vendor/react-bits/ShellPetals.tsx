import { useEffect, useRef } from 'react'
import type React from 'react'

type Particle = {
  x: number
  y: number
  size: number
  speed: number
  sway: number
  phase: number
}

const MAX_PARTICLES = 18
const FRAME_MS = 1000 / 30
// Night only: neutral white specks; Dawn draws nothing.
const SPECK = 'rgb(255 255 255 / 0.4)'

function spawn(width: number, height: number, anywhere: boolean): Particle {
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -12,
    size: 2 + Math.random() * 2,
    // px per second: slow enough to read as drifting, never falling.
    speed: 9 + Math.random() * 12,
    sway: 8 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2
  }
}

function drawStar(ctx: CanvasRenderingContext2D, p: Particle, fill: string, twinkle: number): void {
  const s = p.size * (0.7 + 0.3 * twinkle)
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, -s * 1.6)
  ctx.lineTo(s * 0.35, -s * 0.35)
  ctx.lineTo(s * 1.6, 0)
  ctx.lineTo(s * 0.35, s * 0.35)
  ctx.lineTo(0, s * 1.6)
  ctx.lineTo(-s * 0.35, s * 0.35)
  ctx.lineTo(-s * 1.6, 0)
  ctx.lineTo(-s * 0.35, -s * 0.35)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Drifting four-point specks on a canvas (modeled on React Bits' Particles idea, re-implemented). Night only, neutral
 * white. Capped at 30fps and paused while the document is hidden, the window is blurred, the canvas is off-screen or
 * the theme is Dawn; the loop stops on unmount.
 */
export function ShellPetals({
  className,
  style
}: {
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) {
      return
    }
    let width = 0
    let height = 0
    let particles: Particle[] = []
    let frame = 0
    let last = 0
    let visible = true
    let night = document.documentElement.classList.contains('dark')
    const readTheme = (): void => {
      night = document.documentElement.classList.contains('dark')
      if (!night) {
        ctx.clearRect(0, 0, width, height)
      }
      wake()
    }
    const resize = (): void => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (particles.length === 0) {
        particles = Array.from({ length: MAX_PARTICLES }, () => spawn(width, height, true))
      }
    }
    const running = (): boolean => night && visible && !document.hidden && document.hasFocus()
    const tick = (now: number): void => {
      frame = 0
      if (!running()) {
        return
      }
      frame = requestAnimationFrame(tick)
      if (now - last < FRAME_MS) {
        return
      }
      const dt = Math.min(0.1, last === 0 ? 0 : (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        p.phase += dt * 0.8
        p.y += p.speed * dt
        p.x += Math.sin(p.phase) * p.sway * dt
        if (p.y > height + 12) {
          particles[i] = spawn(width, height, false)
          continue
        }
        drawStar(ctx, p, SPECK, (Math.sin(p.phase * 2.3) + 1) / 2)
      }
    }
    function wake(): void {
      if (frame === 0 && running()) {
        last = 0
        frame = requestAnimationFrame(tick)
      }
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    // A move to a monitor with another scale factor keeps the CSS size, so watch the resolution itself; the query
    // matches only the current ratio, so re-arm it for the new one after each change.
    let dprQuery: MediaQueryList | null = null
    const onDprChange = (): void => {
      resize()
      armDprQuery()
    }
    const armDprQuery = (): void => {
      dprQuery?.removeEventListener('change', onDprChange)
      dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
      dprQuery.addEventListener('change', onDprChange)
    }
    armDprQuery()
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      wake()
    })
    intersection.observe(canvas)
    // Night ↔ Dawn starts or stops the layer; a main-character switch restyles the root too.
    const themeObserver = new MutationObserver(readTheme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-main-character']
    })
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    wake()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      dprQuery?.removeEventListener('change', onDprChange)
      intersection.disconnect()
      themeObserver.disconnect()
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
    }
  }, [])
  return <canvas ref={canvasRef} aria-hidden className={className} style={style} />
}
