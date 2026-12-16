import './desk-pet.css'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type React from 'react'
import { createPortal } from 'react-dom'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { useMediaQuery } from '@/hooks/use-media-query'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { useAnimeWindowIdle } from '@/components/anime/use-anime-window-idle'
import { activateWorktreeAgentPane } from '../sidebar/workspace-card/activity/use-worktree-agent-activation'
import { DESK_PET_HEIGHT, DESK_PET_WIDTH, DeskPetFigure } from './DeskPetFigure'
import { DeskPetOverview } from './DeskPetOverview'
import {
  setDeskPetDock,
  setDeskPetPosition,
  useDeskPetDock,
  useDeskPetPosition
} from './desk-pet-position'
import type { DeskPetRow } from './desk-pet-team'
import { useDeskPetClip } from './use-desk-pet-clip'
import { useDeskPetMotion } from './use-desk-pet-motion'
import { useDeskPetTeam } from './use-desk-pet-team'
import { deskPetSummary, useDeskPetVoice } from './use-desk-pet-voice'

const EDGE = 4
const DRAG_THRESHOLD = 4
/** A drop this close to her dock sends her home. */
const SNAP_DISTANCE = 72
const DOCK_INSET = 12
/** A first click waits this long for a second, so a double-click never flashes the overview. */
const DOUBLE_CLICK_MS = 250

type Point = { left: number; top: number }

/** Whether the pet shows at all: anime decorations, her own switch, and a desktop pointer. */
export function useDeskPetEnabled(): boolean {
  const decorations = useAnimeDecorations()
  const own = useAppStore((s) => s.settings?.animeDeskPet !== false)
  const touch = useMediaQuery('(pointer: coarse)')
  return decorations && own && !touch
}

/** Her home at the crew strip's top edge; reserves its own height so she never covers sidebar rows.
 *  Stays mounted (zero height) while she is away, as the target a drop snaps to. */
export function DeskPetDock(): React.JSX.Element | null {
  const enabled = useDeskPetEnabled()
  const position = useDeskPetPosition()
  if (!enabled) {
    return null
  }
  return (
    <div
      ref={setDeskPetDock}
      className="desk-pet-dock"
      style={{ height: position ? 0 : DESK_PET_HEIGHT + 4 }}
    />
  )
}

type Viewport = { width: number; height: number; minTop: number }

/** The sky bar is a window-drag region that swallows clicks, so she always stands below it. */
function readViewport(): Viewport {
  const bar = document.querySelector('[data-sky-bar]')?.getBoundingClientRect().bottom ?? 0
  return { width: window.innerWidth, height: window.innerHeight, minTop: Math.max(0, bar) + EDGE }
}

function useViewport(): Viewport {
  const [viewport, setViewport] = useState(readViewport)
  useEffect(() => {
    const onResize = (): void => setViewport(readViewport())
    // The sky bar may mount after her.
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return viewport
}

function useHasWidth(element: HTMLElement | null): boolean {
  const [hasWidth, setHasWidth] = useState(false)
  useEffect(() => {
    if (!element) {
      setHasWidth(false)
      return
    }
    const observer = new ResizeObserver(() => setHasWidth(element.offsetWidth > 0))
    observer.observe(element)
    setHasWidth(element.offsetWidth > 0)
    return () => observer.disconnect()
  }, [element])
  return hasWidth
}

function travel(viewport: Viewport): { width: number; height: number } {
  return {
    width: Math.max(1, viewport.width - DESK_PET_WIDTH - 2 * EDGE),
    height: Math.max(1, viewport.height - DESK_PET_HEIGHT - EDGE - viewport.minTop)
  }
}

function clampPoint(point: Point, viewport: Viewport): Point {
  const room = travel(viewport)
  return {
    left: Math.min(Math.max(EDGE, point.left), EDGE + room.width),
    top: Math.min(Math.max(viewport.minTop, point.top), viewport.minTop + room.height)
  }
}

/** Artoria, the desk pet: docked at the sidebar's foot or dragged anywhere in the window. She
 *  announces the team's changes in a bubble and opens the team overview on click. */
export function DeskPet(): React.JSX.Element | null {
  const enabled = useDeskPetEnabled()
  return enabled ? <DeskPetLive /> : null
}

function DeskPetLive(): React.JSX.Element | null {
  const t = useTranslate()
  const { rows, standby } = useDeskPetTeam()
  const paused = useAnimeWindowIdle(true)
  const animated = useAnimeMotion() !== 'off'
  const { mood, line, live, workingCount, waiting, thinking, flashId, say } = useDeskPetVoice(
    rows,
    t,
    paused
  )
  const summary = deskPetSummary(rows, t)
  const position = useDeskPetPosition()
  const dock = useDeskPetDock()
  const dockShown = useHasWidth(dock)
  const viewport = useViewport()
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [drag, setDrag] = useState<Point | null>(null)
  const pet = useDeskPetClip({
    dragging: drag !== null,
    mood,
    flashId,
    waiting,
    workingCount,
    thinking,
    paused,
    animated
  })
  const motion = useDeskPetMotion(animated)
  const anchorRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const justDragged = useRef(false)
  const returnFocus = useRef(false)
  const pendingOpen = useRef<ReturnType<typeof setTimeout> | null>(null)
  const endDrag = useRef<(() => void) | null>(null)
  const overviewId = useId()

  useEffect(
    () => () => {
      endDrag.current?.()
      if (pendingOpen.current) {
        clearTimeout(pendingOpen.current)
      }
    },
    []
  )

  // Fractions of the travel below the sky bar, so a position saved over the bar lands below it.
  const room = travel(viewport)
  const placed: Point | null = drag
    ? drag
    : position
      ? { left: EDGE + position.x * room.width, top: viewport.minTop + position.y * room.height }
      : null

  const dockHome = useCallback((): Point | null => {
    if (!dock || dock.offsetWidth === 0) {
      return null
    }
    const rect = dock.getBoundingClientRect()
    return { left: rect.left + DOCK_INSET, top: rect.bottom - DESK_PET_HEIGHT }
  }, [dock])

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>): void => {
    if (event.button !== 0 || !anchorRef.current) {
      return
    }
    const start = { x: event.clientX, y: event.clientY }
    const rect = anchorRef.current.getBoundingClientRect()
    const origin = { left: rect.left, top: rect.top }
    let moved = false
    let last = origin
    const onMove = (move: PointerEvent): void => {
      const dx = move.clientX - start.x
      const dy = move.clientY - start.y
      if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
        return
      }
      if (!moved) {
        moved = true
        setOpen(false)
      }
      last = clampPoint({ left: origin.left + dx, top: origin.top + dy }, readViewport())
      setDrag(last)
      motion.dragMove(move.clientX, move.clientY, move.timeStamp)
    }
    const detach = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      endDrag.current = null
    }
    // Window listeners: the sprite moves from the dock into the floating layer mid-drag.
    const onUp = (): void => {
      detach()
      if (!moved) {
        return
      }
      justDragged.current = true
      setTimeout(() => {
        justDragged.current = false
      }, 0)
      const home = dockHome()
      if (home && Math.hypot(last.left - home.left, last.top - home.top) < SNAP_DISTANCE) {
        setDeskPetPosition(null)
      } else {
        const now = readViewport()
        const free = travel(now)
        setDeskPetPosition({
          x: (last.left - EDGE) / free.width,
          y: (last.top - now.minTop) / free.height
        })
      }
      setDrag(null)
      motion.drop()
    }
    endDrag.current?.()
    endDrag.current = detach
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const onClick = (event: React.MouseEvent<HTMLButtonElement>): void => {
    if (justDragged.current) {
      return
    }
    if (pet.poke() === 'pout') {
      say(t('artoria.pet.poke.pout', 'Hey! Stop poking me, I have knights to direct >_<'))
    }
    if (pendingOpen.current) {
      clearTimeout(pendingOpen.current)
      pendingOpen.current = null
    }
    if (open) {
      setOpen(false)
    } else if (event.detail === 0) {
      // Enter / Space: no double-click to wait for.
      setOpen(true)
    } else if (event.detail === 1) {
      pendingOpen.current = setTimeout(() => {
        pendingOpen.current = null
        setOpen(true)
      }, DOUBLE_CLICK_MS)
    }
  }

  const goHome = (): void => {
    if (pendingOpen.current) {
      clearTimeout(pendingOpen.current)
      pendingOpen.current = null
    }
    setOpen(false)
    setDeskPetPosition(null)
  }

  const openRow = (row: DeskPetRow): void => {
    if (!row.worktreeId || !row.tabId) {
      return
    }
    setOpen(false)
    activateWorktreeAgentPane(row.worktreeId, row.tabId, row.paneKey, row.executionHostId)
  }

  const docked = !placed
  const hidden = docked && !dockShown
  // Hidden with the sidebar: the overview must not pop back open when she returns.
  if (hidden && open) {
    setOpen(false)
  }
  if (hidden) {
    return null
  }
  const centerX = placed ? placed.left + DESK_PET_WIDTH / 2 : 0
  const bubbleSide = docked || centerX < viewport.width / 2 ? 'right' : 'left'
  const shownLine = line ?? (hovered && !open ? summary : null)

  const figure = (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="desk-pet-anchor">
          <DeskPetFigure
            mood={mood}
            line={open || drag ? null : shownLine}
            live={line !== null && live}
            idleThought={line !== null && !live}
            label={t('artoria.pet.label', 'Artoria: {{summary}}', { summary })}
            bubbleSide={bubbleSide}
            dragging={drag !== null}
            paused={paused}
            clipId={pet.clipId}
            clipPlay={pet.play}
            onClipEnded={pet.onClipEnded}
            tiltRef={motion.tiltRef}
            squashRef={motion.squashRef}
            buttonRef={buttonRef}
            buttonProps={{
              'aria-haspopup': 'dialog',
              'aria-expanded': open,
              'aria-controls': open ? overviewId : undefined,
              onPointerDown,
              onPointerEnter: () => setHovered(true),
              onPointerLeave: () => setHovered(false),
              onClick,
              onDoubleClick: goHome
            }}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        side={docked ? 'right' : placed && placed.top > viewport.height / 2 ? 'top' : 'bottom'}
        align={docked ? 'end' : 'center'}
        sideOffset={8}
        collisionPadding={8}
        id={overviewId}
        className="w-80"
        onEscapeKeyDown={() => {
          returnFocus.current = true
        }}
        onCloseAutoFocus={(event) => {
          // She is an anchor, not a trigger, so Radix has nowhere to send focus back to.
          event.preventDefault()
          if (returnFocus.current) {
            buttonRef.current?.focus()
          }
          returnFocus.current = false
        }}
        onInteractOutside={(event) => {
          const target = event.target
          if (target instanceof Node && anchorRef.current?.contains(target)) {
            event.preventDefault()
          }
        }}
      >
        <DeskPetOverview
          rows={rows}
          standby={standby}
          docked={docked}
          onOpenRow={openRow}
          onDock={goHome}
        />
      </PopoverContent>
    </Popover>
  )

  if (docked) {
    return dock ? createPortal(figure, dock) : null
  }
  return createPortal(
    <div
      className="desk-pet-layer"
      style={{ transform: `translate(${placed.left}px, ${placed.top}px)` }}
    >
      {figure}
    </div>,
    document.body
  )
}
