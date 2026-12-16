import './anime-dome.css'
import '../native-chat/appearance/astral-chat-tokens.css'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/class-names'
import { useAnimeDecorations } from './use-anime-decorations'
import { useAnimeMotion } from './use-anime-motion'
import { useAnimeWindowIdle } from './use-anime-window-idle'
import { useDomeParallax } from './use-dome-parallax'
import type { AnimeMascotMood } from './use-anime-mascot-mood'

const MOTES = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'] as const
/** A plain dome's working stardust; an atmosphere dome raises all seven motes at all times. */
const PLAIN_MOTES = MOTES.slice(0, 5)
const SPARKLES = ['s1', 's2', 's3', 's4'] as const
/** A four-point sparkle with concave sides, in a -10..10 box. */
const SPARKLE_PATH = 'M0 -10 Q1.4 -1.4 10 0 Q1.4 1.4 0 10 Q-1.4 1.4 -10 0 Q-1.4 -1.4 0 -10Z'

/** The arch (round top, squared sill) every piece of character art sits in: the duty desk, the empty
 *  chat and the landing hero. The art is fully lit inside it, over a night-sky fill, a breathing
 *  agent-coloured sill light and a twinkling constellation. With anime decorations off only the sky
 *  shows. While motion is on (subtle or lively) the art loop plays and `mood` drives the portrait's
 *  reaction (breathing, bob, hop, shake); at the lively level stardust rises while it is `working`. */
export function DomeWindow({
  art,
  artVideo,
  videoFit = 'art',
  videoPosition,
  interactive = false,
  atmosphere = false,
  agentKey,
  width,
  height,
  artWidth,
  artOffset = 0,
  mood,
  plate,
  className,
  artClassName,
  children
}: {
  /** Image URL of the bust or portrait shown in the arch. */
  art?: string
  /** Seamless loop of the same art, played instead of the still while motion is on. */
  artVideo?: string
  /** `art`: the loop is framed like the still (artWidth/artOffset). `cover`: an opaque full-frame
   *  loop that fills the arch, with the constellation and stardust screened over it. */
  videoFit?: 'art' | 'cover'
  /** object-position for a `cover` loop; defaults to 50% 20%. */
  videoPosition?: string
  /** Tilts toward the pointer with a little depth between stars and portrait, under a glass spotlight
   *  that follows the pointer (motion on; a gentler tilt at the subtle level). */
  interactive?: boolean
  /** Whole-image motion (the duty desk): the portrait floats and breathes, a silk aurora drifts, an
   *  orbit ring turns, a glass sheen sweeps across, and sparkles and stardust never stop (motion on;
   *  calmer at the subtle level and at rest, fullest while `working` at the lively level). */
  atmosphere?: boolean
  /** Avatar key (claude, gpt, ...) that tints the ring and floor glow. */
  agentKey?: string
  width: number
  height: number
  /** Rendered art width in px; defaults to 150% of the arch so the bust fills it. */
  artWidth?: number
  /** How far below the sill the art's bottom edge sits, in px (crops the waist). */
  artOffset?: number
  mood?: AnimeMascotMood
  /** The nameplate on the sill. */
  plate?: ReactNode
  className?: string
  artClassName?: string
  /** Overlays inside the arch (speech bubbles and the like). */
  children?: ReactNode
}): React.JSX.Element {
  const decorations = useAnimeDecorations()
  const motionLevel = useAnimeMotion()
  // Off under motion 关, Reduce visual effects, reduced motion and with anime decorations off.
  const animated = motionLevel !== 'off'
  const windowIdle = useAnimeWindowIdle(animated)
  const live = decorations && artVideo != null && animated
  const cover = live && videoFit === 'cover'
  const ambient = decorations && atmosphere && animated
  const stardust = ambient || (decorations && motionLevel === 'lively' && mood === 'working')
  // A cover loop has no matching poster: the still stands under it until its first frame is in.
  const [readyVideo, setReadyVideo] = useState<string | null>(null)
  const domeRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  useDomeParallax(domeRef, interactive && animated && !windowIdle)
  useEffect(() => {
    const video = videoRef.current
    if (!video) {
      return
    }
    if (windowIdle) {
      video.pause()
    } else {
      void video.play().catch(() => undefined)
    }
  }, [live, windowIdle, artVideo])
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: custom properties ride on style.
  const style = {
    width,
    height,
    '--astral-dome-art-width': `${artWidth ?? Math.round(width * 1.5)}px`,
    '--astral-dome-art-offset': `${artOffset}px`,
    ...(videoPosition ? { '--astral-dome-video-position': videoPosition } : {})
  } as CSSProperties
  const still = decorations && art && (!live || (cover && readyVideo !== artVideo))
  return (
    <div
      ref={domeRef}
      className={cn('astral-dome', className)}
      style={style}
      data-astral-agent={agentKey}
      data-anime-motion={motionLevel}
      data-anime-reaction={mood}
      data-anime-window-idle={windowIdle ? '' : undefined}
      data-dome-interactive={interactive ? '' : undefined}
      data-dome-atmosphere={ambient ? '' : undefined}
      data-dome-opaque={cover ? '' : undefined}
    >
      {decorations ? <DomeConstellation /> : null}
      {still ? (
        <img
          src={art}
          alt=""
          aria-hidden
          draggable={false}
          decoding="async"
          className={cn('astral-dome-art', artClassName)}
        />
      ) : null}
      {live ? (
        <video
          key={artVideo}
          ref={videoRef}
          src={artVideo}
          poster={cover ? undefined : art}
          aria-hidden
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          data-fit={videoFit}
          onLoadedData={() => setReadyVideo(artVideo)}
          className={cn('astral-dome-art astral-dome-art-video', artClassName)}
        />
      ) : null}
      {ambient ? <DomeAtmosphere /> : null}
      {decorations ? <span className="astral-dome-glow" aria-hidden /> : null}
      {stardust ? (
        <span className="astral-dome-motes" aria-hidden>
          {(ambient ? MOTES : PLAIN_MOTES).map((mote) => (
            <i key={mote} />
          ))}
        </span>
      ) : null}
      {ambient ? <span className="astral-dome-sheen" aria-hidden /> : null}
      {children}
      {plate ? <div className="astral-dome-plate">{plate}</div> : null}
    </div>
  )
}

/** A few joined stars, echoing the halo in the logo: each star twinkles on its own beat and a
 *  champagne pulse of light runs along the lines (motion on). */
function DomeConstellation(): React.JSX.Element {
  return (
    <svg
      className="astral-dome-stars"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <path d="M18 22 L34 14 L52 20 L70 12 L84 24" />
      <path d="M52 20 L58 34" />
      <path className="astral-dome-pulse" pathLength={100} d="M18 22 L34 14 L52 20 L70 12 L84 24" />
      <path
        className="astral-dome-pulse astral-dome-pulse-branch"
        pathLength={100}
        d="M52 20 L58 34"
      />
      <circle className="astral-star astral-star-a" cx="18" cy="22" r="0.9" />
      <circle className="astral-star astral-star-b" cx="34" cy="14" r="1.2" />
      <circle className="astral-star astral-star-c" cx="52" cy="20" r="0.9" />
      <circle className="astral-star astral-star-a" cx="70" cy="12" r="1.3" />
      <circle className="astral-star astral-star-b" cx="84" cy="24" r="0.9" />
      <circle className="astral-star astral-star-c" cx="58" cy="34" r="0.8" />
      <circle className="astral-star astral-star-a" cx="12" cy="48" r="0.6" />
      <circle className="astral-star astral-star-b" cx="90" cy="44" r="0.7" />
    </svg>
  )
}

/** An atmosphere dome's whole-image layers over the portrait: a drifting silk aurora, an astrolabe ring
 *  turning round the arch, and four sparkles twinkling in the upper sky. */
function DomeAtmosphere(): React.JSX.Element {
  return (
    <>
      <span className="astral-dome-aurora" aria-hidden />
      <span className="astral-dome-orbit" aria-hidden>
        <svg viewBox="0 0 100 100">
          <circle className="astral-dome-orbit-ring" cx="50" cy="50" r="48" />
          <circle className="astral-dome-orbit-arc" cx="50" cy="50" r="44" pathLength={100} />
          <circle className="astral-dome-orbit-bead" cx="50" cy="2" r="1.3" />
          <circle className="astral-dome-orbit-bead" cx="94" cy="50" r="0.9" />
        </svg>
      </span>
      <span className="astral-dome-sparkles" aria-hidden>
        {SPARKLES.map((sparkle) => (
          <svg key={sparkle} viewBox="-10 -10 20 20">
            <path d={SPARKLE_PATH} />
          </svg>
        ))}
      </span>
    </>
  )
}
