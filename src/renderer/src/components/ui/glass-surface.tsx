import * as React from 'react'

import { cn } from '@/lib/class-names'

/** bar = sky bar and pane headers; float = menus, popovers, palette, dialogs, toasts; dock = composer dock. */
export type GlassTier = 'bar' | 'float' | 'dock'

export const GLASS_REFRACT_FILTER_ID = 'art-glass-refract'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Class-only use for primitives that cannot render GlassSurface (Radix and cmdk content).
 *  The modifier classes mirror the data attributes GlassSurface sets. */
export function glassSurfaceClass(tier: GlassTier, opts?: { refract?: boolean }): string {
  if (opts?.refract) {
    ensureGlassFilterDefs()
  }
  return cn(
    'art-glass-surface',
    tier !== 'float' && `art-glass-surface--${tier}`,
    opts?.refract && 'art-glass-surface--refract'
  )
}

export function glassSurfaceAttributes(
  tier: GlassTier,
  opts?: { refract?: boolean; nested?: boolean }
): {
  'data-glass-tier': GlassTier
  'data-glass-refract'?: ''
  'data-glass-nested'?: ''
} {
  return {
    'data-glass-tier': tier,
    ...(opts?.refract ? { 'data-glass-refract': '' as const } : {}),
    ...(opts?.nested ? { 'data-glass-nested': '' as const } : {})
  }
}

/** Appends the shared refraction filter to <body> once. a url(#…) backdrop filter is Chromium-only,
 *  and artoria-glass.css only references it under @supports and html[data-glass='full']. */
export function ensureGlassFilterDefs(): void {
  if (typeof document === 'undefined' || document.getElementById(GLASS_REFRACT_FILTER_ID)) {
    return
  }
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.style.position = 'absolute'
  svg.style.pointerEvents = 'none'
  const filter = document.createElementNS(SVG_NS, 'filter')
  filter.id = GLASS_REFRACT_FILTER_ID
  filter.setAttribute('color-interpolation-filters', 'sRGB')
  const turbulence = document.createElementNS(SVG_NS, 'feTurbulence')
  turbulence.setAttribute('type', 'fractalNoise')
  turbulence.setAttribute('baseFrequency', '0.008')
  turbulence.setAttribute('numOctaves', '2')
  turbulence.setAttribute('seed', '7')
  turbulence.setAttribute('result', 'noise')
  const blur = document.createElementNS(SVG_NS, 'feGaussianBlur')
  blur.setAttribute('in', 'noise')
  blur.setAttribute('stdDeviation', '2')
  blur.setAttribute('result', 'map')
  const displace = document.createElementNS(SVG_NS, 'feDisplacementMap')
  displace.setAttribute('in', 'SourceGraphic')
  displace.setAttribute('in2', 'map')
  displace.setAttribute('scale', '18')
  displace.setAttribute('xChannelSelector', 'R')
  displace.setAttribute('yChannelSelector', 'G')
  filter.append(turbulence, blur, displace)
  svg.append(filter)
  document.body.append(svg)
}

/** Mount-time hook for primitives that opt into refraction through glassSurfaceAttributes. */
export function useGlassRefraction(refract: boolean | undefined): void {
  React.useEffect(() => {
    if (refract) {
      ensureGlassFilterDefs()
    }
  }, [refract])
}

type GlassSurfaceProps<T extends React.ElementType> = {
  as?: T
  tier: GlassTier
  /** Honoured for bar and float only, and only while html[data-glass='full']. */
  refract?: boolean
  className?: string
  children?: React.ReactNode
} & Omit<React.ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>

export function GlassSurface<T extends React.ElementType = 'div'>({
  as,
  tier,
  refract,
  className,
  children,
  ...props
}: GlassSurfaceProps<T>): React.JSX.Element {
  const Component: React.ElementType = as ?? 'div'
  useGlassRefraction(refract)
  return (
    <Component
      data-slot="glass-surface"
      {...glassSurfaceAttributes(tier, { refract })}
      className={cn(glassSurfaceClass(tier, { refract }), className)}
      {...props}
    >
      {children}
    </Component>
  )
}
