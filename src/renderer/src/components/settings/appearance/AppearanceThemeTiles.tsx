import type React from 'react'
import { useRef } from 'react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

type BuiltInTheme = GlobalSettings['theme']

const TILE_ORDER: readonly BuiltInTheme[] = ['dark', 'light', 'system']

/** The three built-in themes as radio tiles, each a miniature deck in that theme's colours; selected = the selection line. */
export function AppearanceThemeTiles({
  label,
  value,
  onChange
}: {
  label: string
  value: BuiltInTheme
  onChange: (theme: BuiltInTheme) => void
}): React.JSX.Element {
  const t = useTranslate()
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([])
  const names: Record<BuiltInTheme, string> = {
    dark: t('artoria.wp4.theme.night', 'Night'),
    light: t('artoria.wp4.theme.dawn', 'Dawn'),
    system: t('artoria.wp4.theme.auto', 'Follow system')
  }
  const move = (index: number, step: 1 | -1): void => {
    const next = (index + step + TILE_ORDER.length) % TILE_ORDER.length
    onChange(TILE_ORDER[next])
    tileRefs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} data-art-theme-tiles="">
      {TILE_ORDER.map((theme, index) => {
        const checked = value === theme
        return (
          <button
            key={theme}
            ref={(element) => {
              tileRefs.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            data-art-theme-tile={theme}
            onClick={() => onChange(theme)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                event.preventDefault()
                move(index, 1)
              } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault()
                move(index, -1)
              }
            }}
          >
            <span aria-hidden data-art-theme-thumb={theme}>
              <i data-part="side" />
              <i data-part="main" />
              <i data-part="desk" />
            </span>
            <span data-art-theme-caption="" className={cn(checked && 'art-sel-line')}>
              {names[theme]}
            </span>
          </button>
        )
      })}
    </div>
  )
}
