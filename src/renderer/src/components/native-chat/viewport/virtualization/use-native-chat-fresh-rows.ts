import { useLayoutEffect, useRef, type RefObject } from 'react'
import { nativeChatFreshRowKeys } from './native-chat-fresh-row-keys'

/** A list mounting with this few rows, the newest seconds old, just left the greeting. */
const GREETING_HANDOFF_ROWS = 2
const GREETING_HANDOFF_MS = 15_000

const FRESH_ATTRIBUTE = 'data-native-chat-row-fresh'
/** native-chat-appearance.css entrances; no other animation gates the tag. */
const ENTRANCES = new Set(['native-chat-row-in', 'native-chat-prompt-pop'])

/** Tags just-arrived rows for a one-time entrance and drops the tag after, so a reshown pane never replays it. */
export function useNativeChatFreshRows(
  transcriptKey: string,
  rowKeys: readonly string[],
  transcript: RefObject<HTMLElement | null>,
  rowSentAt: (index: number) => number | undefined
): void {
  const previous = useRef<{ transcriptKey: string; keys: readonly string[] } | null>(null)
  useLayoutEffect(() => {
    const last = previous.current
    previous.current = { transcriptKey, keys: rowKeys }
    let fresh: readonly string[]
    if (last && last.transcriptKey !== transcriptKey) {
      // A switch, or the same chat gaining its session id: nothing is new to the person.
      fresh = []
    } else if (!last) {
      const newest = rowSentAt(rowKeys.length - 1)
      fresh =
        rowKeys.length > 0 &&
        rowKeys.length <= GREETING_HANDOFF_ROWS &&
        newest !== undefined &&
        Date.now() - newest < GREETING_HANDOFF_MS
          ? rowKeys
          : []
    } else {
      fresh = nativeChatFreshRowKeys(last.keys, rowKeys)
    }
    const list = transcript.current
    const level = list?.closest('[data-native-chat-root]')?.getAttribute('data-anime-motion')
    if (fresh.length === 0 || !list || !level || level === 'off') {
      return
    }
    for (const key of fresh) {
      const row = list.querySelector(`[data-native-chat-row-key="${CSS.escape(key)}"]`)
      if (!row) {
        continue
      }
      row.setAttribute(FRESH_ATTRIBUTE, '')
      // Settles on end or cancel; an unrendered row has none, so the tag drops at once.
      const entrances = (typeof row.getAnimations === 'function' ? row.getAnimations() : []).filter(
        (animation) => animation instanceof CSSAnimation && ENTRANCES.has(animation.animationName)
      )
      void Promise.allSettled(entrances.map((entrance) => entrance.finished)).then(() =>
        row.removeAttribute(FRESH_ATTRIBUTE)
      )
    }
  }, [transcriptKey, rowKeys, transcript, rowSentAt])
}
