import { useCallback, useEffect, useRef, useState } from 'react'
import type { DeskPetMood } from '@/assets/anime/anime-pet-sprites'
import type { Translate } from '@/i18n/use-translate'
import { deskPetStepThinking } from './desk-pet-clip-choice'
import type { DeskPetRow, DeskPetRowState } from './desk-pet-team'

type EventKind = 'start' | 'waiting' | 'done' | 'interrupted' | 'failed'
type TeamEvent = { kind: EventKind; agent: string; step: string | null }
/** `live` lines are news for screen readers; idle chatter is not. */
type Line = { id: number; text: string; live: boolean }

const HAPPY_MS = 4000
const OOPS_MS = 6000
const SLEEPY_AFTER_MS = 10 * 60_000
const LINE_MS = 5000
/** Events inside one fixed window after the first are told as one line. */
const BURST_MS = 700
const QUEUE_MAX = 3
const IDLE_LINE_EVERY_MS = 5 * 60_000

/** What changed between two board snapshots; a fresh pet (no previous snapshot) says nothing. */
function deskPetEvents(
  previous: ReadonlyMap<string, DeskPetRowState>,
  rows: readonly DeskPetRow[]
): TeamEvent[] {
  const events: TeamEvent[] = []
  for (const row of rows) {
    const before = previous.get(row.paneKey)
    if (before === row.state) {
      continue
    }
    const wasLive = before === 'working' || before === 'waiting'
    const kind: EventKind | null =
      row.state === 'working'
        ? 'start'
        : row.state === 'waiting'
          ? 'waiting'
          : wasLive
            ? row.state
            : null
    if (kind) {
      events.push({ kind, agent: row.agentName, step: row.step })
    }
  }
  return events
}

function names(agents: string[], t: Translate): string {
  const unique = [...new Set(agents)]
  if (unique.length === 1) {
    return unique[0]!
  }
  if (unique.length === 2) {
    return t('artoria.pet.join.two', '{{a}} and {{b}}', { a: unique[0], b: unique[1] })
  }
  // en counts the others, zh the whole group (「Gemini等3位」).
  return t('artoria.pet.join.many', '{{a}} and {{count}} others', {
    a: unique[0],
    count: unique.length - 1,
    total: unique.length
  })
}

/** A burst of events as at most one line per kind, the most urgent first. */
function deskPetLines(events: readonly TeamEvent[], t: Translate): string[] {
  const lines: string[] = []
  for (const kind of ['failed', 'waiting', 'interrupted', 'done', 'start'] as const) {
    const group = events.filter((event) => event.kind === kind)
    if (group.length === 0) {
      continue
    }
    const agents = group.map((event) => event.agent)
    const single = new Set(agents).size === 1
    const agent = names(agents, t)
    if (kind === 'failed') {
      lines.push(t('artoria.pet.line.failed', '{{agent}} got stuck. Click me to see.', { agent }))
    } else if (kind === 'waiting') {
      lines.push(
        single
          ? t('artoria.pet.line.waiting', '{{agent}} is waiting for your reply', { agent })
          : t('artoria.pet.line.waitingMany', '{{agent}} are waiting for your reply', { agent })
      )
    } else if (kind === 'interrupted') {
      lines.push(
        single
          ? t('artoria.pet.line.interrupted', '{{agent}} has stopped', { agent })
          : t('artoria.pet.line.interruptedMany', '{{agent}} have stopped', { agent })
      )
    } else if (kind === 'done') {
      lines.push(
        single
          ? t('artoria.pet.line.done', '{{agent}} is done!', { agent })
          : t('artoria.pet.line.doneMany', '{{agent}} are done!', { agent })
      )
    } else {
      const step = group.length === 1 ? group[0]!.step : null
      lines.push(
        step
          ? t('artoria.pet.line.startStep', '{{agent}}: {{step}}', { agent, step })
          : single
            ? t('artoria.pet.line.start', '{{agent}} is on it', { agent })
            : t('artoria.pet.line.startMany', '{{agent}} are on it', { agent })
      )
    }
  }
  return lines
}

function idleLines(t: Translate): string[] {
  return [
    t('artoria.pet.idle.watching', 'I am keeping watch.'),
    t('artoria.pet.idle.dispatch', 'Shall I send someone out?'),
    t('artoria.pet.idle.rest', 'A quiet moment. Tea, perhaps?')
  ]
}

/** The team in one short line, for hover and the pet's accessible name. */
export function deskPetSummary(rows: readonly DeskPetRow[], t: Translate): string {
  const count = (state: DeskPetRowState): number => rows.filter((row) => row.state === state).length
  const parts = [
    count('failed') > 0
      ? t('artoria.pet.summary.failed', '{{count}} stuck', { count: count('failed') })
      : null,
    count('waiting') > 0
      ? t('artoria.pet.summary.waiting', '{{count}} waiting for you', { count: count('waiting') })
      : null,
    count('working') > 0
      ? t('artoria.pet.summary.working', '{{count}} working', { count: count('working') })
      : null
  ].filter((part): part is string => part !== null)
  return parts.length > 0
    ? parts.join(' · ')
    : t('artoria.pet.summary.idle', 'The agent team is standing by')
}

/** Artoria's face and speech for the team's live status: transitions become queued, coalesced
 *  bubble lines; a good finish cheers, a failure worries, a long quiet spell dozes. Waiting on the
 *  user alone keeps her calm (idle face); the bubble says who is waiting. The state cues beside the
 *  mood pick her clip. */
export function useDeskPetVoice(
  rows: readonly DeskPetRow[],
  t: Translate,
  /** The window is idle: no idle chatter. */
  paused: boolean
): {
  mood: DeskPetMood
  line: string | null
  live: boolean
  workingCount: number
  waiting: boolean
  /** Her one working agent is still planning (no step yet, or a thinking step). */
  thinking: boolean
  /** Identity of the current happy/oops flash; null outside one. */
  flashId: number | null
  /** Queues a line of her own (a reaction to the user), announced like news. */
  say: (text: string) => void
} {
  const previous = useRef<Map<string, DeskPetRowState> | null>(null)
  const pending = useRef<TeamEvent[]>([])
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nextId = useRef(0)
  const tRef = useRef(t)
  // Stamped when the first snapshot lands (effects run in order, before the timers below read them).
  const lastActiveAt = useRef(0)
  const lastIdleLineAt = useRef(0)
  const [flash, setFlash] = useState<{ mood: 'happy' | 'oops'; until: number } | null>(null)
  const [sleepy, setSleepy] = useState(false)
  const [lines, setLines] = useState<Line[]>([])
  const workingRows = rows.filter((row) => row.state === 'working')
  const workingCount = workingRows.length
  const working = workingCount > 0
  const thinking = working && workingRows.every((row) => deskPetStepThinking(row.step))
  const waiting = rows.some((row) => row.state === 'waiting')
  const active = working || waiting

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(
    () => () => {
      if (flushTimer.current) {
        clearTimeout(flushTimer.current)
      }
    },
    []
  )

  const enqueue = useCallback((texts: readonly string[], live: boolean): void => {
    setLines((queue) => {
      const fresh = texts.filter((text) => !queue.some((line) => line.text === text))
      if (fresh.length === 0) {
        return queue
      }
      const merged = [...queue, ...fresh.map((text) => ({ id: ++nextId.current, text, live }))]
      // Keep the line on screen; drop the oldest waiting ones.
      return merged.length > QUEUE_MAX ? [merged[0]!, ...merged.slice(-(QUEUE_MAX - 1))] : merged
    })
  }, [])

  useEffect(() => {
    const next = new Map(rows.map((row) => [row.paneKey, row.state]))
    const before = previous.current
    previous.current = next
    if (!before) {
      lastActiveAt.current = Date.now()
      lastIdleLineAt.current = Date.now()
      return
    }
    const events = deskPetEvents(before, rows)
    if (events.length === 0) {
      return
    }
    lastActiveAt.current = Date.now()
    lastIdleLineAt.current = Date.now()
    setSleepy(false)
    const failed = events.some((event) => event.kind === 'failed')
    const done = events.some((event) => event.kind === 'done')
    if (failed || done) {
      const now = Date.now()
      // A worry is never cut short by a cheer.
      setFlash((current) =>
        failed
          ? { mood: 'oops', until: now + OOPS_MS }
          : current?.mood === 'oops' && current.until > now
            ? current
            : { mood: 'happy', until: now + HAPPY_MS }
      )
    }
    pending.current.push(...events)
    // A fixed window from the first event, so a steady stream is still told.
    if (flushTimer.current === null) {
      flushTimer.current = setTimeout(() => {
        flushTimer.current = null
        const told = deskPetLines(pending.current, tRef.current)
        pending.current = []
        enqueue(told, true)
      }, BURST_MS)
    }
  }, [rows, enqueue])

  // Each line gets its own 5 s, however often the queue behind it changes.
  const headId = lines[0]?.id
  useEffect(() => {
    if (headId === undefined) {
      return
    }
    const timer = setTimeout(
      () => setLines((queue) => (queue[0]?.id === headId ? queue.slice(1) : queue)),
      LINE_MS
    )
    return () => clearTimeout(timer)
  }, [headId])

  useEffect(() => {
    if (!flash) {
      return
    }
    const timer = setTimeout(() => setFlash(null), Math.max(0, flash.until - Date.now()))
    return () => clearTimeout(timer)
  }, [flash])

  useEffect(() => {
    if (active) {
      lastActiveAt.current = Date.now()
      setSleepy(false)
      return
    }
    const timer = setTimeout(
      () => setSleepy(true),
      Math.max(0, lastActiveAt.current + SLEEPY_AFTER_MS - Date.now())
    )
    return () => clearTimeout(timer)
  }, [active, flash])

  const mood: DeskPetMood = flash?.mood ?? (working ? 'working' : sleepy ? 'sleepy' : 'idle')
  const quiet = mood === 'idle' && !waiting && !paused && lines.length === 0

  useEffect(() => {
    if (!quiet) {
      return
    }
    const timer = setTimeout(
      () => {
        lastIdleLineAt.current = Date.now()
        const pool = idleLines(tRef.current)
        enqueue([pool[Math.floor(Math.random() * pool.length)]!], false)
      },
      Math.max(0, lastIdleLineAt.current + IDLE_LINE_EVERY_MS - Date.now())
    )
    return () => clearTimeout(timer)
  }, [quiet, enqueue])

  const say = useCallback((text: string): void => enqueue([text], true), [enqueue])

  return {
    mood,
    line: lines[0]?.text ?? null,
    live: lines[0]?.live ?? false,
    workingCount,
    waiting,
    thinking,
    flashId: flash?.until ?? null,
    say
  }
}
