import { createContext } from 'react'

/** The agent whose mascot a chat surface stages behind its content; undefined stages nothing. */
export const NativeChatStageAgentContext = createContext<string | null | undefined>(undefined)

/** Where a chat surface reads its own agent status (its pane key), and which conversation it shows,
 *  for the mascot's mood; null outside a single-agent chat. */
export type NativeChatMascotStatusSource = { paneKey: string | null; conversation: string }

export const NativeChatMascotStatusContext = createContext<NativeChatMascotStatusSource | null>(
  null
)

/** The project this chat belongs to, for the console's bay; null only outside any chat host. */
export type NativeChatOwner = { worktreeId?: string | null; repoId?: string | null }
export const NativeChatOwnerContext = createContext<NativeChatOwner | null>(null)
