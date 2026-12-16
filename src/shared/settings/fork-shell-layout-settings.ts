/** Settings for the fork's Antigravity-style shell, composed into GlobalSettings. */
export type ForkShellLayoutSettings = {
  /** Shows the bottom status bar; off by default in this shell (Settings > Appearance > Show status bar). */
  showStatusBar?: boolean
  /** One-shot marker for the shell layout reset (rail off, status bar hidden, new font default). */
  forkShellLayoutVersion?: number
}
