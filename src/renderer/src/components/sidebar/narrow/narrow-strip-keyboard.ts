import { textFieldClaimsActionKey } from '@/lib/keyboard/text-field-shortcut-policy'
import { hasVisibleOverlay } from '@/lib/overlay-interaction/visible-overlay'
import { listHiddenByRailPage } from '@/components/app-rail/app-rail-navigation'
import { useAppStore } from '@/store/index'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { keybindingMatchesAction } from '../../../../../shared/keybindings/matching'

/**
 * Under 900px the list is hidden behind the narrow node strip. Focus-the-list lands on the strip's current trail,
 * and the list's own keys (which would walk hidden rows) stay off. True when the strip owns the key.
 */
export function narrowStripTakesKey(
  e: KeyboardEvent,
  platform: NodeJS.Platform,
  keybindings: Parameters<typeof keybindingMatchesAction>[3]
): boolean {
  const strip = document.querySelector<HTMLElement>(
    '[data-sky-starmap][data-narrow] .sky-node-strip'
  )
  if (!strip) {
    return false
  }
  if (
    keybindingMatchesAction('sidebar.focusWorktreeList', e, platform, keybindings) &&
    !textFieldClaimsActionKey(e, 'sidebar.focusWorktreeList') &&
    !hasVisibleOverlay()
  ) {
    const trail =
      strip.querySelector<HTMLElement>('.sky-node-strip-trail[aria-current]') ??
      strip.querySelector<HTMLElement>('.sky-node-strip-trail')
    trail?.focus()
    e.preventDefault()
  }
  return true
}

/** The workspace list is mounted but hidden (a rail page, or the narrow strip, which then takes the key itself). */
export function sidebarListHidden(e: KeyboardEvent): boolean {
  return (
    listHiddenByRailPage() ||
    narrowStripTakesKey(e, getShortcutPlatform(), useAppStore.getState().keybindings)
  )
}
