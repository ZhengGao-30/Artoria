/** Artoria's desk-pet faces: same canvas (about 256x320), feet on one baseline. */
export const DESK_PET_MOODS = ['idle', 'working', 'happy', 'oops', 'sleepy'] as const

export type DeskPetMood = (typeof DESK_PET_MOODS)[number]

const FILES = import.meta.glob<string>('./pet/artoria-pet-*.webp', {
  eager: true,
  query: '?url',
  import: 'default'
})

/** The sprite for a mood, falling back to idle when that file is missing. */
export function deskPetSpriteUrl(mood: DeskPetMood): string | undefined {
  return FILES[`./pet/artoria-pet-${mood}.webp`] ?? FILES['./pet/artoria-pet-idle.webp']
}
