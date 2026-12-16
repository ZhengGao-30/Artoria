import { useSyncExternalStore } from 'react'

const ATTRIBUTES = ['data-window-material', 'data-theme-background']

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ATTRIBUTES })
  return () => observer.disconnect()
}

function read(): boolean {
  const root = document.documentElement
  return !ATTRIBUTES.some((name) => root.hasAttribute(name))
}

/**
 * True while the shell frame paints its own flat tone, i.e. no window material or theme image shows through it. The
 * ambient petals need that tone behind the transparent sidebar; over a material or image they would hurt legibility.
 */
export function useShellBackdropPlain(): boolean {
  return useSyncExternalStore(subscribe, read, () => true)
}
