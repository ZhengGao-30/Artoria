import type { AnimeAvatarId } from './anime-assets'

/** Chibi expression variants per avatar; neutral is the plain avatar in anime-assets. */
export const ANIME_EXPRESSIONS = ['working', 'happy', 'oops', 'sleepy'] as const

export type AnimeExpression = (typeof ANIME_EXPRESSIONS)[number]

const FILES = import.meta.glob<string>('./expressions/*.webp', {
  eager: true,
  query: '?url',
  import: 'default'
})

/** The avatar wearing an expression, or undefined when that sprite is missing (callers keep the neutral avatar). */
export function animeExpressionUrl(
  avatar: AnimeAvatarId,
  expression: AnimeExpression
): string | undefined {
  // avatar-default is Artoria now; its old sprites show the retired white/blue girl.
  if (avatar === 'avatar-default' || avatar === 'avatar-artoria') {
    return undefined
  }
  return FILES[`./expressions/${avatar}-${expression}.webp`]
}
