const RAMP_MIX: readonly (readonly [step: number, accent: number, toward: string])[] = [
  [50, 10, '#ffffff'],
  [100, 20, '#ffffff'],
  [200, 40, '#ffffff'],
  [300, 65, '#ffffff'],
  [400, 85, '#ffffff'],
  [500, 100, '#ffffff'],
  [600, 85, '#000000'],
  [700, 70, '#000000'],
  [800, 50, '#000000'],
  [900, 30, '#000000']
]

/**
 * Points the main-character accent at an app theme's own accent, for a theme whose tokens already
 * passed safePluginThemeTokens. Why: the character ramps switch off under a theme, so without this
 * --primary and --ring follow the theme while 新对话, selection lines and other --mc-* reads stay
 * Artoria's. CSS can't do it: an unset --primary points back at --mc-fill, which would cycle.
 */
export function themeMainCharacterTokens(
  tokens: Readonly<Record<string, string>>
): Record<string, string> {
  const fill = tokens['--primary']
  const text = tokens['--text-link'] ?? tokens['--ring'] ?? fill
  const ring = tokens['--ring'] ?? fill
  // Why only with a fill: an unset --primary stays the built-in fill, and its ramp must match it.
  const out: Record<string, string> = fill
    ? Object.fromEntries(
        RAMP_MIX.map(([step, amount, toward]) => [
          `--mc-${step}`,
          amount === 100 ? fill : `color-mix(in oklab, ${fill} ${amount}%, ${toward})`
        ])
      )
    : {}
  if (fill) {
    out['--mc-fill'] = fill
    // Its contrast was checked against the theme's fill only, never the character's.
    if (tokens['--primary-foreground']) {
      out['--mc-on'] = tokens['--primary-foreground']
    }
  }
  if (text) {
    out['--mc-text'] = text
  }
  if (ring) {
    out['--mc-ring'] = ring
  }
  return out
}
