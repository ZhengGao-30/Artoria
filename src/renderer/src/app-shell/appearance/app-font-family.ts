import { DEFAULT_APP_FONT_FAMILY } from '../../../../shared/app-lifecycle/appearance/app-font-family'
import {
  buildFontFamilyList,
  prepareFontFallbacks,
  splitFontFamilyList
} from '../../../../shared/styles/font-family-list'

/** The UI language's CJK faces, which main.css picks by html lang; the Latin faces carry no Han or kana. */
export const APP_CJK_FONT_FAMILY = 'var(--app-cjk-font-family)'

// Matches main.css's first-paint stack so mounting never swaps fonts; bundled Geist covers Linux without Google Sans.
const APP_FONT_FALLBACKS = [
  ...prepareFontFallbacks([
    DEFAULT_APP_FONT_FAMILY,
    'Google Sans',
    'Segoe UI Variable Text',
    'Segoe UI',
    '-apple-system',
    'BlinkMacSystemFont',
    'Geist'
  ]),
  // Bare: quoted, var() would name a font rather than substitute the faces.
  { lower: APP_CJK_FONT_FAMILY, quoted: APP_CJK_FONT_FAMILY },
  ...prepareFontFallbacks(['system-ui', 'sans-serif'])
]

export function buildAppFontFamily(fontFamily: string | null | undefined): string {
  return buildFontFamilyList(splitFontFamilyList(fontFamily ?? ''), APP_FONT_FALLBACKS)
}
