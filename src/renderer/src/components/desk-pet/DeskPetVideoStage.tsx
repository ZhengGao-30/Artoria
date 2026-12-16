import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type React from 'react'
import {
  DESK_PET_CLIPS,
  deskPetClipUrl,
  type DeskPetClipId
} from '@/assets/anime/anime-pet-clips'
import { deskPetSpriteUrl, type DeskPetMood } from '@/assets/anime/anime-pet-sprites'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { DESK_PET_CLIP_FRAME, DESK_PET_POSTER_FRAME } from './desk-pet-frame'

/** The crossfade in desk-pet.css; the layer underneath is dropped once it has run. */
const FADE_MS = 80

type StageClip = { key: string; id: DeskPetClipId; url: string }
/** `front` is on screen; `leaving` stays under it while it fades in (the poster before the first clip). */
type Stage = { front: StageClip | null; leaving: StageClip | 'poster' | null }
type Layer = 'leaving' | 'front' | 'incoming'

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}
const readHidden = (): boolean => document.hidden
const neverHidden = (): boolean => false

function DeskPetPoster({ mood }: { mood: DeskPetMood }): React.JSX.Element {
  return (
    <img
      className="desk-pet-poster"
      src={deskPetSpriteUrl(mood)}
      alt=""
      draggable={false}
      decoding="async"
      style={DESK_PET_POSTER_FRAME}
    />
  )
}

/** Artoria's figure: her transparent clip on two stacked video layers, so a new clip only replaces
 *  the old one once its first frame is decoded. With motion off, a missing file or a decode error
 *  she stands as the still for `mood` and no decoder runs. */
export function DeskPetVideoStage({
  clipId = null,
  play = 0,
  mood,
  paused = false,
  onClipEnded
}: {
  clipId?: DeskPetClipId | null
  /** Bumped to restart the same clip from its first frame. */
  play?: number
  mood: DeskPetMood
  /** The window is idle: the clip holds its frame. */
  paused?: boolean
  /** A one-shot clip played out. */
  onClipEnded?: (clipId: DeskPetClipId) => void
}): React.JSX.Element {
  const motionLevel = useAnimeMotion()
  const hidden = useSyncExternalStore(subscribeVisibility, readHidden, neverHidden)
  const [broken, setBroken] = useState<readonly string[]>([])
  const url = clipId ? deskPetClipUrl(clipId) : undefined
  if (motionLevel === 'off' || !clipId || !url || broken.includes(url)) {
    return (
      <span className="desk-pet-video-frame" data-render="sprite">
        <span key={mood} className="desk-pet-hop">
          <span className="desk-pet-bob">
            <DeskPetPoster mood={mood} />
          </span>
        </span>
      </span>
    )
  }
  return (
    <DeskPetClipLayers
      clip={{ key: `${clipId}:${play}`, id: clipId, url }}
      mood={mood}
      halted={paused || hidden}
      onClipEnded={onClipEnded}
      onBroken={(failed) =>
        setBroken((list) => (list.includes(failed) ? list : [...list, failed]))
      }
    />
  )
}

function DeskPetClipLayers({
  clip,
  mood,
  halted,
  onClipEnded,
  onBroken
}: {
  clip: StageClip
  mood: DeskPetMood
  halted: boolean
  onClipEnded?: (clipId: DeskPetClipId) => void
  onBroken: (url: string) => void
}): React.JSX.Element {
  const rootRef = useRef<HTMLSpanElement | null>(null)
  const [stage, setStage] = useState<Stage>({ front: null, leaving: null })
  const incoming = stage.front?.key === clip.key ? null : clip
  const incomingKey = incoming?.key
  const frontKey = stage.front?.key
  const leaving = stage.leaving
  const leavingKey = leaving === null || leaving === 'poster' ? leaving : leaving.key

  useEffect(() => {
    if (leavingKey === null) {
      return
    }
    const timer = setTimeout(
      () => setStage((current) => ({ ...current, leaving: null })),
      FADE_MS + 40
    )
    return () => clearTimeout(timer)
  }, [leavingKey])

  // A clip that comes back while still fading out keeps its element, which already has a frame and
  // fires no `loadeddata`: rewind it, and `seeked` promotes it instead.
  useEffect(() => {
    const video = incomingKey
      ? rootRef.current?.querySelector<HTMLVideoElement>('video[data-layer="incoming"]')
      : null
    if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      video.currentTime = 0
    }
  }, [incomingKey])

  // Held while the window is idle or hidden; a one-shot that already ended keeps its last frame.
  useEffect(() => {
    for (const video of rootRef.current?.querySelectorAll('video') ?? []) {
      if (halted) {
        video.pause()
      } else if (video.dataset.layer === 'front' && video.paused && !video.ended) {
        void video.play().catch(() => undefined)
      }
    }
  }, [halted, frontKey])

  const promote = (event: React.SyntheticEvent<HTMLVideoElement>, next: StageClip): void => {
    const video = event.currentTarget
    if (video.dataset.layer !== 'incoming') {
      return
    }
    if (!halted) {
      void video.play().catch(() => undefined)
    }
    setStage((current) =>
      current.front?.key === next.key ? current : { front: next, leaving: current.front ?? 'poster' }
    )
  }

  const layers: [StageClip, Layer][] = []
  if (leaving !== null && leaving !== 'poster' && leaving.key !== incomingKey) {
    layers.push([leaving, 'leaving'])
  }
  if (stage.front) {
    layers.push([stage.front, 'front'])
  }
  if (incoming) {
    layers.push([incoming, 'incoming'])
  }
  return (
    <span ref={rootRef} className="desk-pet-video-frame" data-render="video">
      {stage.front === null || leaving === 'poster' ? <DeskPetPoster mood={mood} /> : null}
      {layers.map(([layerClip, layer]) => (
        <video
          key={layerClip.key}
          className="desk-pet-clip"
          data-layer={layer}
          src={layerClip.url}
          loop={DESK_PET_CLIPS[layerClip.id].loop}
          muted
          playsInline
          preload="auto"
          aria-hidden
          style={DESK_PET_CLIP_FRAME}
          onLoadedData={(event) => promote(event, layerClip)}
          onSeeked={(event) => promote(event, layerClip)}
          onEnded={layer === 'front' ? () => onClipEnded?.(layerClip.id) : undefined}
          onError={() => onBroken(layerClip.url)}
        />
      ))}
    </span>
  )
}
