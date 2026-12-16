/** The pet's box and hitbox: 140px tall so her face and outfit read clearly at 1x beside the sidebar. */
export const DESK_PET_HEIGHT = 140
export const DESK_PET_WIDTH = 114
/** How tall she renders inside the box: feet on the bottom edge, 8px of headroom. */
export const DESK_PET_CHARACTER_HEIGHT = DESK_PET_HEIGHT - 8

type Canvas = { width: number; height: number; top: number; feet: number; centerX: number }

/** Clips: 640x360, character y=66..327 (261px, 72.5% of the frame), centred on x=322. */
const CLIP_CANVAS: Canvas = { width: 640, height: 360, top: 66, feet: 327, centerX: 322 }
/** Stills: 256x320, standing character y=35..306, centred on x=128. */
const POSTER_CANVAS: Canvas = { width: 256, height: 320, top: 35, feet: 306, centerX: 128 }

export type DeskPetArtFrame = { width: number; height: number; bottom: number; marginLeft: number }

/** Size and offsets (px) for art laid out at `left: 50%` of the box, so the character is exactly
 *  DESK_PET_CHARACTER_HEIGHT tall, centred, with her soles on the box's bottom edge. */
export function deskPetArtFrame(canvas: Canvas): DeskPetArtFrame {
  const scale = DESK_PET_CHARACTER_HEIGHT / (canvas.feet - canvas.top)
  const round = (value: number): number => Math.round(value * 100) / 100
  return {
    width: round(canvas.width * scale),
    height: round(canvas.height * scale),
    bottom: round(-(canvas.height - canvas.feet) * scale),
    marginLeft: round(-canvas.centerX * scale)
  }
}

/** ≈324x182, 17px of transparent margin below her shoes hangs under the box. */
export const DESK_PET_CLIP_FRAME = deskPetArtFrame(CLIP_CANVAS)
export const DESK_PET_POSTER_FRAME = deskPetArtFrame(POSTER_CANVAS)
