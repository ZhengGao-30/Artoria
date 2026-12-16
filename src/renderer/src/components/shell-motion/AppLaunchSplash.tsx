import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import wakeVideo from '@/assets/brand/launch/artoria-wake.webm'
import wakeStill from '@/assets/brand/launch/artoria-wake-last.webp'
import wakeWireFace from '@/assets/brand/launch/artoria-wake-wire-face.webp'
import wakeWireHair from '@/assets/brand/launch/artoria-wake-wire-hair.webp'
import wakeWireSpark from '@/assets/brand/launch/artoria-wake-wire-spark.webp'
import { useAppStore } from '@/store/index'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { ArtoriaLaunchTitle, type LaunchTitlePhase } from './ArtoriaLaunchTitle'
import { LaunchHud } from './LaunchHud'
import { createLaunchSound, type LaunchSound } from './launch-sound'
import {
  initialLaunchSplashKind,
  launchSplashKind,
  markLaunchSplashShown,
  rememberLaunchSplashLevel,
  type LaunchSplashKind
} from './launch-splash-plan'
import './launch-splash.css'

// The window shows after first paint; one still unfocused this long after mount is a background launch.
const FOCUS_GRACE_MS = 3000
// Dark pre-roll with one light line; it doubles as buffering time for the clip.
const PREROLL_MS = 1700
const PREROLL_WAIT_MS = 1800
const GHOST_MS = 90
const STALL_MS = 2000
// Mesh layers over the darkened render at the cut; each fades on its own beat (see launch-splash.css).
const WIRE_LAYERS = [
  { layer: 'hair', src: wakeWireHair },
  { layer: 'face', src: wakeWireFace },
  { layer: 'spark', src: wakeWireSpark }
]
// Clip times (seconds): the outline builds once the render has resolved under the wireframe, fills with
// chrome as her eyes open (the iris glints at 2.7s), and the splash leaves after a short hold.
const TITLE_BUILD_S = 0.35
const TITLE_LIT_S = 2.55
const EXIT_S = 5
// While the app is still restoring, the clip loops its steady open-eyed tail instead of freezing.
const LOOP_FROM_S = 4
const SHORT_HOLD_MS = 2600
// Caps how long a finished splash waits for the app to restore its UI.
const READY_CAP_MS = 5000

type Stage = 'cover' | 'play' | 'leaving' | 'done'
type Beat = 'preroll' | 'ghost' | 'live'

/**
 * Artoria wakes, after the reference opening: a dark pre-roll with one light line, a hard cut to her
 * wireframe, the render resolving under it, then the wordmark builds as an outline and fills with chrome
 * as her eyes open.
 * Subtle and lively play the clip with its sound (unless Launch sound is off); the still version is the
 * fallback when the clip cannot play; off, reduced motion and Reduce visual effects show nothing.
 * The cover is part of the first paint, any click or key skips, and background launches never see it.
 */
export function AppLaunchSplash(): React.JSX.Element | null {
  const t = useTranslate()
  const level = useAnimeMotion()
  const settingsLoaded = useAppStore((s) => s.settings != null)
  const reduceEffects = useAppStore((s) => s.settings?.reduceVisualEffects === true)
  const ready = useAppStore((s) => s.persistedUIReady)
  const soundOn = useAppStore((s) => s.settings?.launchSound !== false)
  const [initialKind] = useState(initialLaunchSplashKind)
  const [kind, setKind] = useState<LaunchSplashKind>(initialKind)
  const [stage, setStage] = useState<Stage>(initialKind === 'none' ? 'done' : 'cover')
  const [beat, setBeat] = useState<Beat>('preroll')
  const [title, setTitle] = useState<LaunchTitlePhase>('off')
  const [ended, setEnded] = useState(false)
  const [focused, setFocused] = useState(() => document.hasFocus())
  const [run, setRun] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  // Read by the exiting element, whose props froze at the last playing render.
  const leavingRef = useRef(false)
  const soundRef = useRef<LaunchSound | null>(null)

  const leave = useCallback(() => {
    leavingRef.current = true
    soundRef.current?.finish()
    soundRef.current = null
    setStage((current) => (current === 'cover' || current === 'play' ? 'leaving' : current))
  }, [])

  const reachClipTime = useCallback((time: number) => {
    if (time >= TITLE_BUILD_S) {
      setTitle((phase) => (phase === 'off' ? 'build' : phase))
    }
    if (time >= TITLE_LIT_S) {
      setTitle('lit')
    }
    if (time >= EXIT_S) {
      setEnded(true)
    }
  }, [])

  // The cues follow the picture: pre-roll at the start, then the cut, the letter build and the eye glint.
  useEffect(() => {
    if (stage !== 'play' || kind !== 'full' || !soundOn || soundRef.current) {
      return
    }
    soundRef.current = createLaunchSound()
    soundRef.current.play('preroll')
  }, [stage, kind, soundOn, run])

  useEffect(() => {
    if (beat === 'live') {
      soundRef.current?.play('cut')
    }
  }, [beat])

  useEffect(() => {
    if (title === 'build') {
      soundRef.current?.play('build')
    } else if (title === 'lit') {
      soundRef.current?.play('glint')
    }
  }, [title])

  useEffect(() => {
    if (stage === 'done') {
      soundRef.current?.dispose()
      soundRef.current = null
    }
  }, [stage])

  useEffect(
    () => () => {
      soundRef.current?.dispose()
      soundRef.current = null
    },
    []
  )

  // Frame-accurate beats from the clip itself (timeupdate below is the coarse fallback).
  useEffect(() => {
    const video = videoRef.current
    if (beat !== 'live' || kind !== 'full' || !video || !('requestVideoFrameCallback' in video)) {
      return
    }
    let handle = 0
    const onFrame = (_now: number, meta: VideoFrameCallbackMetadata): void => {
      reachClipTime(meta.mediaTime)
      handle = video.requestVideoFrameCallback(onFrame)
    }
    handle = video.requestVideoFrameCallback(onFrame)
    return () => video.cancelVideoFrameCallback(handle)
  }, [beat, kind, run, reachClipTime])

  useEffect(() => {
    if (settingsLoaded) {
      rememberLaunchSplashLevel(launchSplashKind(level, reduceEffects))
    }
  }, [settingsLoaded, level, reduceEffects])

  useEffect(() => {
    if (stage !== 'cover' || !settingsLoaded) {
      return
    }
    const real = launchSplashKind(level, reduceEffects)
    if (real === 'none') {
      setStage('done')
      return
    }
    setKind(real)
    if (focused) {
      markLaunchSplashShown()
      setStage('play')
    }
  }, [stage, settingsLoaded, level, reduceEffects, focused])

  useEffect(() => {
    if (stage !== 'cover' || focused) {
      return
    }
    const timer = window.setTimeout(() => setStage('done'), FOCUS_GRACE_MS)
    const onFocus = (): void => setFocused(true)
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [stage, focused])

  useEffect(() => {
    if (stage !== 'play') {
      return
    }
    const timers: number[] = []
    const at = (ms: number, fn: () => void): void => {
      timers.push(window.setTimeout(fn, ms))
    }
    if (kind === 'full') {
      const cut = (): void => {
        setBeat('ghost')
        at(GHOST_MS, () => {
          setBeat('live')
          void videoRef.current?.play().catch(() => setKind('short'))
        })
        at(GHOST_MS + STALL_MS, () => {
          if ((videoRef.current?.currentTime ?? 0) === 0) {
            setKind('short')
          }
        })
      }
      // Cut only once the clip can play through, so the close-up never starts on a frozen frame.
      const tryCut = (waited: number): void => {
        if ((videoRef.current?.readyState ?? 0) >= 3) {
          cut()
        } else if (waited >= PREROLL_WAIT_MS) {
          setKind('short')
        } else {
          at(150, () => tryCut(waited + 150))
        }
      }
      at(PREROLL_MS, () => tryCut(0))
    } else {
      setBeat('live')
      at(120, () => setTitle((phase) => (phase === 'off' ? 'build' : phase)))
      at(1000, () => setTitle('lit'))
      at(SHORT_HOLD_MS, () => setEnded(true))
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [stage, kind, run])

  useEffect(() => {
    if (stage !== 'play' || !ended) {
      return
    }
    const timer = window.setTimeout(leave, ready ? 0 : READY_CAP_MS)
    return () => window.clearTimeout(timer)
  }, [stage, ended, ready, leave])

  useEffect(() => {
    if (stage !== 'play') {
      return
    }
    // Swallowed so the skipping key never reaches the app underneath.
    const onKey = (event: KeyboardEvent): void => {
      event.preventDefault()
      event.stopPropagation()
      leave()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [stage, leave])

  // Dev-only replay so hidden test windows can record the splash.
  useEffect(() => {
    if (!import.meta.env.DEV) {
      return
    }
    const target = window as Window & { __artoriaReplaySplash?: (kind?: LaunchSplashKind) => void }
    target.__artoriaReplaySplash = (replayKind = 'full') => {
      soundRef.current?.dispose()
      soundRef.current = null
      setKind(replayKind === 'none' ? 'full' : replayKind)
      setBeat('preroll')
      setTitle('off')
      setEnded(false)
      leavingRef.current = false
      setRun((value) => value + 1)
      setStage('play')
    }
    return () => {
      delete target.__artoriaReplaySplash
    }
  }, [])

  const visible = stage === 'cover' || stage === 'play'
  const playing = stage === 'play'

  return (
    <AnimatePresence onExitComplete={() => setStage('done')}>
      {visible ? (
        <motion.div
          key={`artoria-splash-${run}`}
          aria-hidden
          data-launch-splash=""
          data-kind={kind}
          data-beat={playing ? beat : 'cover'}
          className={cn(
            'artoria-splash fixed inset-0 z-[200] overflow-hidden',
            playing ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          )}
          onPointerDown={playing ? leave : undefined}
          initial={false}
          exit={{ opacity: 0, scale: 1.015, filter: 'blur(14px)' }}
          transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
        >
          {kind === 'full' ? (
            <video
              ref={videoRef}
              className="artoria-splash-media artoria-splash-video"
              src={wakeVideo}
              muted
              playsInline
              preload="auto"
              onTimeUpdate={(event) => reachClipTime(event.currentTarget.currentTime)}
              onEnded={(event) => {
                if (leavingRef.current) {
                  return
                }
                const video = event.currentTarget
                video.currentTime = LOOP_FROM_S
                void video.play().catch(() => undefined)
              }}
              onError={() => setKind('short')}
            />
          ) : (
            <img
              className="artoria-splash-media artoria-splash-still"
              src={wakeStill}
              alt=""
              draggable={false}
            />
          )}
          <div className="artoria-splash-media artoria-splash-wire">
            {WIRE_LAYERS.map(({ layer, src }) => (
              <img key={layer} data-layer={layer} src={src} alt="" draggable={false} />
            ))}
          </div>
          <div className="artoria-splash-shade" />
          <span className="artoria-splash-flash" />
          <LaunchHud beat={playing ? beat : 'cover'} title={title} />
          <ArtoriaLaunchTitle
            phase={title}
            tagline={t('artoriaLaunch.tagline', 'Your agent team is ready')}
            subline={t('artoriaLaunch.subline', 'AGENT TEAM · COMMAND MODE')}
          />
          {playing ? (
            <span className="artoria-splash-skip">
              {t('artoriaLaunch.skipHint', 'Click or press any key to skip')}
            </span>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
