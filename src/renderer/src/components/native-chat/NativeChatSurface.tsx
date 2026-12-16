import { useContext, useMemo, type ReactNode } from 'react'
import { cn } from '@/lib/class-names'
import { LinkActionPopover } from '@/components/link-actions/LinkActionPopover'
import {
  normalizeSyntaxColorScheme,
  SyntaxColorSchemeContext
} from '@/lib/syntax-highlighting/syntax-color-scheme'
import { NATIVE_CHAT_APPEARANCE_ROOT_CLASS } from './appearance/native-chat-appearance-style'
import { NativeChatFindBar } from './viewport/find/NativeChatFindBar'
import {
  NativeChatFindQueryContext,
  nativeChatFindQuery
} from './viewport/find/native-chat-find-query'
import { NativeChatSessionHistoryScopeContext } from './native-chat-session-history-scope'
import { NativeChatLinkProviders } from './links/actions/NativeChatLinkProviders'
import type { NativeChatSurfaceState } from './use-native-chat-surface'
import { NativeChatVideoNotesHost } from './media/notes/video/NativeChatVideoNotesHost'
import { astralAgentKey } from '../anime/AnimeMoodAvatar'
import './appearance/astral-chat-tokens.css'
import './appearance/native-chat-astral.css'
import {
  NativeChatMascotStatusContext,
  NativeChatStageAgentContext,
  type NativeChatMascotStatusSource
} from './native-chat-stage-agent'
import { useAnimeMotion } from '../anime/use-anime-motion'
import { AnimeMascotContext, useAnimeMascotMood } from '../anime/use-anime-mascot-mood'
import { useNativeChatPaneMoodStatus } from './session/status/use-native-chat-pane-mood-status'
import { useAnimeWindowIdle } from '../anime/use-anime-window-idle'
import { useNativeChatTypingQuiet } from './composer/editor/use-native-chat-typing-quiet'

/** Every chat screen's root: the surface's handlers, appearance, context menu, link popover, and
 *  the link handler its rows read, and the Session History its composer's `/resume` opens. */
export function NativeChatSurface({
  surface,
  working,
  children,
  className,
  stageAgent,
  mascotStatus,
  turnStopped = false,
  ...dataAttributes
}: {
  surface: NativeChatSurfaceState
  working: boolean
  children: ReactNode
  /** The single agent this chat speaks with (the Astral spine, console and avatars); else NativeChatStageAgentContext's. */
  stageAgent?: string | null
  /** This chat's own status pane and conversation, for the mascot; else NativeChatMascotStatusContext's. */
  mascotStatus?: NativeChatMascotStatusSource
  /** The person stopped the current turn here, so its end is not a success. */
  turnStopped?: boolean
  /** Extra root classes, e.g. the size container a structured chat's worker dock measures. */
  className?: string
} & Record<`data-${string}`, string | undefined>): React.JSX.Element {
  const {
    rootRef,
    rootProps,
    appearance,
    onLinkClick,
    openFile,
    sessionHistory,
    find,
    menu,
    linkActionRequest,
    closeLinkActions
  } = surface
  const syntaxColorScheme = normalizeSyntaxColorScheme(appearance.colorScheme)
  const contextAgent = useContext(NativeChatStageAgentContext)
  const shownAgent = stageAgent === undefined ? contextAgent : stageAgent
  // One agent's conversation gets the Astral look (spine, console); group chats keep theirs.
  const astral = shownAgent !== undefined
  const motionLevel = useAnimeMotion()
  const statusSource = useContext(NativeChatMascotStatusContext)
  const status = mascotStatus ?? statusSource
  const { attention, ending, model, paneWorking } = useNativeChatPaneMoodStatus(status?.paneKey)
  const mood = useAnimeMascotMood({
    conversation: status?.conversation ?? surface.tabId,
    working,
    attention,
    ending,
    paneWorking,
    stopped: turnStopped
  })
  const windowIdle = useAnimeWindowIdle(motionLevel === 'lively')
  const mascot = useMemo(
    () => ({ mood, agent: astral ? (shownAgent ?? null) : null, model }),
    [mood, astral, shownAgent, model]
  )
  const typingQuiet = useNativeChatTypingQuiet(rootRef, motionLevel !== 'off')
  return (
    <div
      ref={rootRef}
      data-native-chat-root="true"
      data-native-chat-working={working ? 'true' : 'false'}
      data-astral-chat={astral ? '' : undefined}
      data-astral-agent={astral ? astralAgentKey(shownAgent) : undefined}
      data-anime-motion={motionLevel}
      data-anime-mood={mood}
      data-anime-window-idle={windowIdle ? '' : undefined}
      tabIndex={-1}
      {...dataAttributes}
      {...rootProps}
      onKeyDownCapture={(event) => {
        typingQuiet(event)
        rootProps.onKeyDownCapture(event)
      }}
      className={cn(
        NATIVE_CHAT_APPEARANCE_ROOT_CLASS,
        // Static: focus:outline-none toggles a variable on this ::selection owner, restyling the whole transcript.
        'flex h-full min-h-0 w-full flex-col outline-none',
        className
      )}
      style={appearance}
      data-native-chat-scheme={appearance.colorScheme}
    >
      <SyntaxColorSchemeContext.Provider value={syntaxColorScheme}>
        <NativeChatLinkProviders links={{ onLinkClick, openFile }}>
          <NativeChatSessionHistoryScopeContext.Provider value={sessionHistory}>
            <NativeChatFindQueryContext value={find.isOpen ? nativeChatFindQuery(find.query) : ''}>
              <AnimeMascotContext value={mascot}>{children}</AnimeMascotContext>
            </NativeChatFindQueryContext>
          </NativeChatSessionHistoryScopeContext.Provider>
        </NativeChatLinkProviders>
      </SyntaxColorSchemeContext.Provider>

      {menu}
      <LinkActionPopover request={linkActionRequest} onClose={closeLinkActions} />
      <NativeChatVideoNotesHost root={rootRef} />
    </div>
  )
}

/** The surface's Find bar, placed by each screen over its transcript. */
export function NativeChatSurfaceFindBar({
  surface,
  isVisible
}: {
  surface: NativeChatSurfaceState
  isVisible: boolean
}): React.JSX.Element | null {
  return surface.find.isOpen ? (
    <NativeChatFindBar key={surface.findKey} find={surface.find} isVisible={isVisible} />
  ) : null
}
