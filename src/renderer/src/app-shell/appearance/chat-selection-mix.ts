import { MIN_TEXT_CONTRAST } from './plugin-theme-contrast-rules'
import { browserColorProbe, paintedThemeColors, type ColorProbe } from './plugin-theme-tokens'
import { contrastRatio, mix, type Rgba } from '../../../../shared/color/rgba-contrast'

export const CHAT_SELECTION_MIX_TOKEN = '--chat-selection-mix'
// Keep in sync with --chat-selection-mix in main.css: about as deep as the system highlight.
export const CHAT_SELECTION_MIX = { light: 30, dark: 40 } as const

// Why a floor: a selection lighter than this is hard to see, which is worse than dim selected text.
const MIN_VISIBLE_MIX = 15

/**
 * How much link hue the chat selection mixes into the chat background: Orca's own depth, lowered
 * (down to a visible floor) to the deepest mix that keeps selected text 4.5:1.
 */
export function chatSelectionMixOver(
  text: Rgba,
  canvas: Rgba,
  hue: Rgba,
  base: 'light' | 'dark'
): number {
  const deepest = CHAT_SELECTION_MIX[base]
  if (text[3] < 1 || canvas[3] < 1 || hue[3] < 1) {
    return deepest
  }
  for (let percent = deepest; percent >= MIN_VISIBLE_MIX; percent--) {
    if (contrastRatio(mix(hue, canvas, percent), text) >= MIN_TEXT_CONTRAST) {
      return percent
    }
  }
  return MIN_VISIBLE_MIX
}

/** chatSelectionMixOver for a theme's tokens, which already passed safePluginThemeTokens. */
export function chatSelectionMix(
  tokens: Readonly<Record<string, string>>,
  base: 'light' | 'dark',
  builtIns: Readonly<Record<string, string>>,
  probe: ColorProbe
): number {
  const effective = paintedThemeColors(tokens, base, builtIns, probe)
  const text = effective('--chat-selection-foreground')
  const canvas = effective('--chat-canvas')
  const hue = effective('--text-link')
  return text && canvas && hue
    ? chatSelectionMixOver(text, canvas, hue, base)
    : CHAT_SELECTION_MIX[base]
}

// --callout-note in main.css follows the chat's own scheme: the main character's 700 (light) or 400 (dark) step.
const ORCA_LINK_STEP = { light: '--mc-700', dark: '--mc-400' } as const
const ARTORIA_LINK_HUE = { light: '#71449d', dark: '#bc88f4' } as const

function orcaLinkHue(base: 'light' | 'dark'): string {
  const value =
    typeof document === 'undefined'
      ? ''
      : getComputedStyle(document.documentElement).getPropertyValue(ORCA_LINK_STEP[base]).trim()
  return value || ARTORIA_LINK_HUE[base]
}

let lastTerminalMix: { key: string; mix: number } | null = null

/** chatSelectionMixOver for a chat painted in the terminal's colors and scheme. */
export function terminalChatSelectionMix(
  colors: { foreground: string; background: string },
  chatBase: 'light' | 'dark',
  probe: ColorProbe = browserColorProbe
): number {
  // Why cache: every pane recomputes its chat style per width bucket while resizing; the key
  // names the character so the style read below runs only on a miss.
  const character =
    typeof document === 'undefined'
      ? ''
      : (document.documentElement.dataset.mainCharacter ?? 'artoria')
  const key = `${colors.foreground}|${colors.background}|${chatBase}|${character}`
  if (lastTerminalMix?.key === key && probe === browserColorProbe) {
    return lastTerminalMix.mix
  }
  const text = probe(colors.foreground)
  const canvas = probe(colors.background)
  const hue = probe(orcaLinkHue(chatBase))
  const mixed =
    text && canvas && hue
      ? chatSelectionMixOver(text, canvas, hue, chatBase)
      : CHAT_SELECTION_MIX[chatBase]
  if (probe === browserColorProbe && text && canvas && hue) {
    lastTerminalMix = { key, mix: mixed }
  }
  return mixed
}
