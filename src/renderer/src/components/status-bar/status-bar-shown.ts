import type { AppState } from '@/store/types'
import { isStatusBarShown } from '../../../../shared/status-bar/status-bar-shown'

/** Whether the bottom bar renders: the View toggle and the Appearance "Show status bar" setting must both allow it. */
export function selectStatusBarShown(
  state: Pick<AppState, 'statusBarVisible' | 'settings'>
): boolean {
  return isStatusBarShown(state.statusBarVisible, state.settings?.showStatusBar)
}

/** Clears whichever of the two flags keeps the bar hidden, so every "show" control actually shows it. */
export function showStatusBar(
  state: Pick<AppState, 'statusBarVisible' | 'settings' | 'setStatusBarVisible' | 'updateSettings'>
): void {
  if (!state.statusBarVisible) {
    state.setStatusBarVisible(true)
  }
  if (state.settings?.showStatusBar !== true) {
    void state.updateSettings({ showStatusBar: true })
  }
}
