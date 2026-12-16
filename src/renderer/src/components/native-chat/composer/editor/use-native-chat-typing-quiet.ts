import { useCallback, useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

/** How long after the last key the chat's decorations resume. */
const QUIET_MS = 1400

/** Marks the chat root while the user types in its editor, so decorative loops pause (only the
 *  composer's focus glow keeps moving). One attribute write per typing burst, one timer. */
export function useNativeChatTypingQuiet(
  rootRef: RefObject<HTMLDivElement | null>,
  enabled: boolean
): (event: KeyboardEvent<HTMLDivElement>) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const root = rootRef.current
      const target = event.target
      if (
        !enabled ||
        !root ||
        !(target instanceof Element) ||
        !target.closest('[data-native-chat-prompt-editor]')
      ) {
        return
      }
      if (!root.hasAttribute('data-anime-typing')) {
        root.setAttribute('data-anime-typing', '')
      }
      clearTimeout(timer.current)
      timer.current = setTimeout(() => root.removeAttribute('data-anime-typing'), QUIET_MS)
    },
    [enabled, rootRef]
  )
}
