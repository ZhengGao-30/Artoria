import artoriaPortraitLoop from '@/assets/brand/artoria-portrait-loop.webm'
import { animeBustIdFor } from './anime-assets'

// Why a glob: a bust-<agent>-loop.webm dropped into ./videos plays with no code change.
const FILES = import.meta.glob<string>('./videos/bust-*-loop.webm', {
  eager: true,
  query: '?url',
  import: 'default'
})

/** The agent's living portrait for the dome window: a full-frame night-sky loop (600x716), Artoria's
 *  own portrait loop for her and unknown agents, or undefined when the agent has none yet. */
export function animeBustVideoUrl(agent: string | null | undefined): string | undefined {
  const id = animeBustIdFor(agent)
  return FILES[`./videos/${id}-loop.webm`] ?? (id === 'bust-artoria' ? artoriaPortraitLoop : undefined)
}

/** Where to anchor that loop when it covers the arch: the busts frame head to waist, so their faces sit
 *  high; Artoria's portrait is a close-up and is shown lower so her face clears the nameplate. */
export function animeBustVideoPosition(agent: string | null | undefined): string {
  const id = animeBustIdFor(agent)
  return id === 'bust-artoria' && !FILES[`./videos/${id}-loop.webm`] ? '50% 35%' : '50% 20%'
}
