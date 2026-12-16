import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'artoria.desk-pet.position-v1'

/** Where the undocked pet stands: each axis a 0–1 fraction of her free travel in the window. Null = docked. */
export type DeskPetPosition = { x: number; y: number } | null

let cached: DeskPetPosition | undefined
const listeners = new Set<() => void>()

function unit(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : null
}

function read(): DeskPetPosition {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) {
      return null
    }
    const x = 'x' in parsed ? unit(parsed.x) : null
    const y = 'y' in parsed ? unit(parsed.y) : null
    return x === null || y === null ? null : { x, y }
  } catch {
    return null
  }
}

function getPosition(): DeskPetPosition {
  if (cached === undefined) {
    cached = read()
  }
  return cached
}

export function setDeskPetPosition(next: DeskPetPosition): void {
  const value = next ? { x: unit(next.x) ?? 0, y: unit(next.y) ?? 0 } : null
  cached = value
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Storage can be unavailable; the position still holds for this session.
  }
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useDeskPetPosition(): DeskPetPosition {
  return useSyncExternalStore(subscribe, getPosition, () => null)
}

// The sidebar publishes its dock slot here; the pet renders into it while docked.
let dock: HTMLElement | null = null
const dockListeners = new Set<() => void>()

export function setDeskPetDock(element: HTMLElement | null): void {
  if (dock === element) {
    return
  }
  dock = element
  for (const listener of dockListeners) {
    listener()
  }
}

function subscribeDock(listener: () => void): () => void {
  dockListeners.add(listener)
  return () => dockListeners.delete(listener)
}

export function useDeskPetDock(): HTMLElement | null {
  return useSyncExternalStore(
    subscribeDock,
    () => dock,
    () => null
  )
}
