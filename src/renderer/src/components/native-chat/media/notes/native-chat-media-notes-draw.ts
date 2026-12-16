import {
  nativeChatNoteImageSize,
  type NativeChatMediaNote,
  type NativeChatNoteMark
} from './native-chat-media-notes'
import { GENERATED_NOTE_IMAGE_MAX_BYTES } from '../../../../../../shared/native-chat/media-notes/generated-note-image'

type MarkColors = { mark: string; edge: string }

/** Drawn into the image the agent receives, so read the main character's accent once per draw;
 *  keep in step with --media-note / --media-note-foreground in main.css. */
function markColors(): MarkColors {
  const style = getComputedStyle(document.documentElement)
  const edge = style.getPropertyValue('--art-read').trim() || '#0a0a0a'
  return { mark: style.getPropertyValue('--mc-text').trim() || '#bc88f4', edge }
}

/** Where a mark's number badge sits, in output pixels: a pin's badge above-right of its tip, a box's
 *  at its top-left corner; always whole inside the image, so a mark at an edge keeps its number. */
export function nativeChatNoteBadgePoint(
  mark: NativeChatNoteMark,
  width: number,
  height: number,
  radius: number
): { x: number; y: number } {
  const inside = (value: number, size: number): number =>
    Math.min(Math.max(value, radius), Math.max(radius, size - radius))
  const point =
    mark.kind === 'box'
      ? { x: mark.x * width, y: mark.y * height }
      : { x: mark.x * width + radius * 0.8, y: mark.y * height - radius * 1.1 }
  return { x: inside(point.x, width), y: inside(point.y, height) }
}

/** An accent line over a wider surface-coloured one, so a mark reads on dark and light pictures alike. */
function strokeWithEdge(
  context: CanvasRenderingContext2D,
  colors: MarkColors,
  draw: () => void
): void {
  const width = context.lineWidth
  context.strokeStyle = colors.edge
  context.lineWidth = width * 2
  draw()
  context.strokeStyle = colors.mark
  context.lineWidth = width
  draw()
}

/** Smaller steps tried when a marked image encodes over the byte budget. */
const FIT_STEPS = 4
const FIT_SCALE = 0.75

/** Draws `source` with each note's numbered mark into a PNG within the edge and byte limits agents
 *  accept; an image that encodes too large is drawn again smaller. */
export async function drawNativeChatNotesImage(
  source: ImageBitmapSource,
  sourceSize: { width: number; height: number },
  notes: readonly NativeChatMediaNote[]
): Promise<Blob> {
  let { width, height } = nativeChatNoteImageSize(sourceSize.width, sourceSize.height)
  for (let step = 0; ; step += 1) {
    const blob = await drawNotesImageAt(source, width, height, notes)
    if (blob.size <= GENERATED_NOTE_IMAGE_MAX_BYTES) {
      return blob
    }
    if (step >= FIT_STEPS) {
      throw new Error('The marked image is too large to send.')
    }
    width = Math.max(1, Math.round(width * FIT_SCALE))
    height = Math.max(1, Math.round(height * FIT_SCALE))
  }
}

async function drawNotesImageAt(
  source: ImageBitmapSource,
  width: number,
  height: number,
  notes: readonly NativeChatMediaNote[]
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  try {
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas drawing is unavailable.')
    }
    // Decoded straight to the output size: a full-size second decode of a large source would cost
    // up to ~160 MB more at 33 MP (measured), this costs about the output's own size.
    const bitmap = await createImageBitmap(source, {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: 'high'
    })
    try {
      context.drawImage(bitmap, 0, 0)
    } finally {
      bitmap.close()
    }
    const unit = Math.max(width, height) / 1000
    const radius = Math.max(9, 14 * unit)
    const colors = markColors()
    for (const note of notes) {
      const { mark } = note
      context.lineWidth = Math.max(2, 3 * unit)
      if (mark.kind === 'box') {
        const box = [
          mark.x * width,
          mark.y * height,
          mark.width * width,
          mark.height * height
        ] as const
        context.fillStyle = colors.mark
        context.globalAlpha = 0.16
        context.fillRect(...box)
        context.globalAlpha = 1
        strokeWithEdge(context, colors, () => context.strokeRect(...box))
      } else {
        const badge = nativeChatNoteBadgePoint(mark, width, height, radius)
        strokeWithEdge(context, colors, () => {
          context.beginPath()
          context.moveTo(mark.x * width, mark.y * height)
          context.lineTo(badge.x, badge.y)
          context.stroke()
        })
      }
      const badge = nativeChatNoteBadgePoint(mark, width, height, radius)
      context.beginPath()
      context.arc(badge.x, badge.y, radius, 0, Math.PI * 2)
      context.fillStyle = colors.mark
      context.fill()
      context.lineWidth = Math.max(2, 2.5 * unit)
      context.strokeStyle = colors.edge
      context.stroke()
      context.fillStyle = colors.edge
      context.font = `600 ${Math.round(radius * 1.15)}px system-ui, sans-serif`
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(String(note.number), badge.x, badge.y + radius * 0.05)
    }
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error('The marked image could not be encoded.')),
        'image/png'
      )
    )
  } finally {
    // Release the backing store at once rather than waiting for collection.
    canvas.width = 0
    canvas.height = 0
  }
}
