import type * as Monaco from 'monaco-editor'

import {
  DEFAULT_MAIN_CHARACTER,
  isMainCharacterId,
  type MainCharacterId
} from '../../../../../shared/settings/main-character-settings'

type MonacoModule = { editor: Pick<typeof Monaco.editor, 'defineTheme'> }

/** Built-in editor colours on the neutral v2 bases; the accent keys come from the main character. */
export const ARTORIA_MONACO_COLORS: Record<'light' | 'dark', Record<string, string>> = {
  dark: {
    'editor.background': '#0a0a0a',
    'editor.foreground': '#f2f2f2',
    'editorGutter.background': '#0a0a0a',
    'editor.lineHighlightBackground': '#ffffff08',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#767676',
    'editorLineNumber.activeForeground': '#c4c4c4',
    'editorIndentGuide.background1': '#222222',
    'editorIndentGuide.activeBackground1': '#5c5c5c',
    'editorWidget.background': '#1f1f1f',
    'editorWidget.border': '#2e2e2e',
    'editorSuggestWidget.background': '#1f1f1f',
    'editorSuggestWidget.border': '#2e2e2e',
    'editorSuggestWidget.selectedBackground': '#2a2a2a',
    'editorHoverWidget.background': '#1f1f1f',
    'editorHoverWidget.border': '#2e2e2e',
    'list.activeSelectionBackground': '#2a2a2a',
    'input.background': '#060606',
    'scrollbarSlider.background': '#ffffff1f',
    'scrollbarSlider.hoverBackground': '#ffffff33',
    'scrollbarSlider.activeBackground': '#ffffff47'
  },
  light: {
    'editor.background': '#ffffff',
    'editor.foreground': '#141414',
    'editorGutter.background': '#ffffff',
    'editor.lineHighlightBackground': '#0000000a',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#808080',
    'editorLineNumber.activeForeground': '#141414',
    'editorIndentGuide.background1': '#e6e6e6',
    'editorIndentGuide.activeBackground1': '#a3a3a3',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#d9d9d9',
    'editorSuggestWidget.background': '#ffffff',
    'editorSuggestWidget.border': '#d9d9d9',
    'editorSuggestWidget.selectedBackground': '#efefef',
    'editorHoverWidget.background': '#ffffff',
    'editorHoverWidget.border': '#d9d9d9',
    'list.activeSelectionBackground': '#efefef',
    'input.background': '#f6f6f6',
    'scrollbarSlider.background': '#0000001f',
    'scrollbarSlider.hoverBackground': '#00000033',
    'scrollbarSlider.activeBackground': '#00000047'
  }
}

// Per character and theme: [ring / cursor / selection, light fill for find and bracket tints, highlight text].
// Generated from the --char-* ramps in main.css (Night 400 / 400 / 200, Dawn 600 / 400 / 700); Monaco needs
// both themes' hex values at once, which the live document cannot give.
const CHARACTER_TONES: Record<
  MainCharacterId,
  Record<'light' | 'dark', [string, string, string]>
> = {
  artoria: { dark: ['#bc88f4', '#bc88f4', '#e1caff'], light: ['#8b57be', '#bc88f4', '#71449d'] },
  claude: { dark: ['#f47f46', '#f47f46', '#ffc8af'], light: ['#bc4e04', '#f47f46', '#993d00'] },
  gpt: { dark: ['#aa98db', '#aa98db', '#d9cff9'], light: ['#7a68a6', '#aa98db', '#625389'] },
  gemini: { dark: ['#e07cc9', '#e07cc9', '#febfed'], light: ['#aa4b96', '#e07cc9', '#8b397b'] },
  grok: { dark: ['#f87586', '#f87586', '#ffc4c8'], light: ['#bf4358', '#f87586', '#9d3245'] },
  kimi: { dark: ['#a3a3af', '#a3a3af', '#d5d5dd'], light: ['#73737e', '#a3a3af', '#5d5c66'] },
  deepseek: { dark: ['#859dff', '#859dff', '#c7d4ff'], light: ['#566acd', '#859dff', '#4454aa'] }
}

function documentMainCharacter(): MainCharacterId {
  const value =
    typeof document === 'undefined' ? null : document.documentElement.dataset.mainCharacter
  return isMainCharacterId(value) ? value : DEFAULT_MAIN_CHARACTER
}

/** The base editor colours with the accent-carrying keys in the main character's ramp. */
export function artoriaMonacoColors(
  base: 'light' | 'dark',
  character: MainCharacterId = documentMainCharacter()
): Record<string, string> {
  const [ring, fill, text] = CHARACTER_TONES[character][base]
  const dark = base === 'dark'
  return {
    ...ARTORIA_MONACO_COLORS[base],
    'editorCursor.foreground': ring,
    // Text selection is the fill at 28% (Night) / 22% (Dawn), like the document's ::selection.
    'editor.selectionBackground': `${ring}${dark ? '47' : '38'}`,
    'editor.inactiveSelectionBackground': `${ring}${dark ? '24' : '1c'}`,
    'editor.selectionHighlightBackground': `${ring}${dark ? '24' : '1c'}`,
    'editor.wordHighlightBackground': `${ring}${dark ? '24' : '1c'}`,
    'editor.wordHighlightStrongBackground': `${ring}${dark ? '33' : '2e'}`,
    'editor.findMatchBackground': `${fill}${dark ? '59' : '80'}`,
    'editor.findMatchHighlightBackground': `${fill}${dark ? '2e' : '40'}`,
    'editorBracketMatch.border': `${ring}99`,
    'editorBracketMatch.background': `${fill}${dark ? '1a' : '26'}`,
    'editorLink.activeForeground': dark ? ring : text,
    'list.focusOutline': ring,
    'list.highlightForeground': text,
    focusBorder: ring,
    'inputOption.activeBorder': ring
  }
}

let lastDefinition: {
  monaco: MonacoModule
  rules: Record<'light' | 'dark', Monaco.editor.ITokenThemeRule[]>
} | null = null
let accentObserver: MutationObserver | null = null

function defineThemes(
  monaco: MonacoModule,
  rules: Record<'light' | 'dark', Monaco.editor.ITokenThemeRule[]>
): void {
  monaco.editor.defineTheme('vs-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: rules.dark,
    colors: artoriaMonacoColors('dark')
  })
  monaco.editor.defineTheme('vs', {
    base: 'vs',
    inherit: true,
    rules: rules.light,
    colors: artoriaMonacoColors('light')
  })
}

/** Redefines Monaco's built-in names so every setTheme('vs' | 'vs-dark') caller gets the palette, and
 *  again whenever the main character changes (redefining the active theme repaints open editors). */
export function defineArtoriaMonacoThemes(
  monaco: MonacoModule,
  rules: Record<'light' | 'dark', Monaco.editor.ITokenThemeRule[]> = { light: [], dark: [] }
): void {
  lastDefinition = { monaco, rules }
  defineThemes(monaco, rules)
  if (
    accentObserver ||
    typeof MutationObserver === 'undefined' ||
    typeof document === 'undefined'
  ) {
    return
  }
  accentObserver = new MutationObserver(() => {
    if (lastDefinition) {
      defineThemes(lastDefinition.monaco, lastDefinition.rules)
    }
  })
  accentObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-main-character']
  })
}
