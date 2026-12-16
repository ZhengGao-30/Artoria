import type React from 'react'
import type { DeskPetClipId } from '@/assets/anime/anime-pet-clips'
import type { DeskPetMood } from '@/assets/anime/anime-pet-sprites'
import { glassSurfaceAttributes, glassSurfaceClass } from '@/components/ui/glass-surface'
import { cn } from '@/lib/class-names'
import { DESK_PET_HEIGHT, DESK_PET_WIDTH } from './desk-pet-frame'
import { DeskPetVideoStage } from './DeskPetVideoStage'

export { DESK_PET_HEIGHT, DESK_PET_WIDTH } from './desk-pet-frame'

/** Artoria with her speech bubble. Only the button (her 114x140 box) takes pointer events; her clip
 *  overhangs it. Without a `clipId` she stands as the still for `mood`. */
export function DeskPetFigure({
  mood,
  line,
  live = true,
  idleThought = false,
  label,
  bubbleSide,
  dragging = false,
  paused = false,
  clipId = null,
  clipPlay = 0,
  onClipEnded,
  tiltRef,
  squashRef,
  buttonRef,
  buttonProps
}: {
  mood: DeskPetMood
  line: string | null
  /** False for hover and idle text: shown, but not announced (the button's label already says it). */
  live?: boolean
  /** The line is her own idle musing: a softer, italic bubble. */
  idleThought?: boolean
  label: string
  bubbleSide: 'left' | 'right'
  dragging?: boolean
  /** The window is idle: her clip holds still. */
  paused?: boolean
  clipId?: DeskPetClipId | null
  /** Bumped to restart the same clip. */
  clipPlay?: number
  onClipEnded?: (clipId: DeskPetClipId) => void
  /** Wrappers the drag physics writes transforms to: the lean, then the landing squash. */
  tiltRef?: React.Ref<HTMLSpanElement>
  squashRef?: React.Ref<HTMLSpanElement>
  buttonRef?: React.Ref<HTMLButtonElement>
  buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement>
}): React.JSX.Element {
  return (
    <div
      className="desk-pet"
      data-mood={mood}
      data-bubble-side={bubbleSide}
      data-dragging={dragging ? '' : undefined}
      data-paused={paused ? '' : undefined}
      data-idle-thought={line && idleThought ? '' : undefined}
      style={{ width: DESK_PET_WIDTH, height: DESK_PET_HEIGHT }}
    >
      <div className="desk-pet-bubble-slot" aria-live="polite">
        {line ? (
          <div
            {...glassSurfaceAttributes('float')}
            className={cn('desk-pet-bubble', glassSurfaceClass('float'))}
            aria-hidden={live ? undefined : true}
          >
            <span className="desk-pet-bubble-text">{line}</span>
          </div>
        ) : null}
      </div>
      <button
        ref={buttonRef}
        type="button"
        className="desk-pet-sprite"
        aria-label={label}
        {...buttonProps}
      >
        <span ref={tiltRef} className="desk-pet-tilt">
          <span ref={squashRef} className="desk-pet-squash">
            <DeskPetVideoStage
              clipId={clipId}
              play={clipPlay}
              mood={mood}
              paused={paused}
              onClipEnded={onClipEnded}
            />
          </span>
        </span>
      </button>
    </div>
  )
}
