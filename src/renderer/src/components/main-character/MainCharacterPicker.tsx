import type React from 'react'
import { useRef } from 'react'
import { cn } from '@/lib/class-names'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import type { MainCharacterId } from '../../../../shared/settings/main-character-settings'
import { MAIN_CHARACTERS } from './main-characters'
import './main-character-picker.css'

type TileStyle = React.CSSProperties & Record<'--tile-fill-dawn' | '--tile-fill-night', string>

/** 主角色: one portrait tile per character; arrows, Home and End move and select. */
export function MainCharacterPicker({
  label,
  value,
  onChange,
  size = 'default'
}: {
  label: string
  value: MainCharacterId
  onChange: (id: MainCharacterId) => void
  /** Compact is 48x60 tiles, for onboarding. */
  size?: 'default' | 'compact'
}): React.JSX.Element {
  const decorations = useAnimeDecorations()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const select = (index: number): void => {
    const count = MAIN_CHARACTERS.length
    const next = (index + count) % count
    onChange(MAIN_CHARACTERS[next].id)
    refs.current[next]?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      data-main-character-picker=""
      data-size={size}
      className="main-character-picker"
    >
      {MAIN_CHARACTERS.map((character, index) => {
        const checked = value === character.id
        const style: TileStyle = {
          '--tile-fill-dawn': `var(--char-${character.id}-600)`,
          '--tile-fill-night': `var(--char-${character.id}-400)`
        }
        return (
          <button
            key={character.id}
            ref={(element) => {
              refs.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={character.name}
            tabIndex={checked ? 0 : -1}
            data-main-character-tile={character.id}
            className="main-character-picker__tile"
            style={style}
            onClick={() => onChange(character.id)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                event.preventDefault()
                select(index + 1)
              } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault()
                select(index - 1)
              } else if (event.key === 'Home') {
                event.preventDefault()
                select(0)
              } else if (event.key === 'End') {
                event.preventDefault()
                select(MAIN_CHARACTERS.length - 1)
              }
            }}
          >
            {decorations && character.portrait ? (
              <span className="main-character-picker__frame" aria-hidden>
                <img
                  src={character.portrait}
                  alt=""
                  draggable={false}
                  decoding="async"
                  data-cutout={character.cutout ? '' : undefined}
                />
              </span>
            ) : (
              // Decorations off: the one place a swatch appears, her fill with her initial.
              <span className="main-character-picker__swatch" aria-hidden>
                {character.name.charAt(0)}
              </span>
            )}
            <span className={cn('main-character-picker__name', checked && 'art-sel-line')}>
              {character.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
