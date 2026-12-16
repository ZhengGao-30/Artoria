/** The bottom bar renders only when the View toggle and the Appearance "Show status bar" setting both allow it. */
export function isStatusBarShown(
  statusBarVisible: boolean | undefined,
  showStatusBar: boolean | undefined
): boolean {
  return statusBarVisible !== false && showStatusBar === true
}
