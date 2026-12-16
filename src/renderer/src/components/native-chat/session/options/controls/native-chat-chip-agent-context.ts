import { createContext } from 'react'

/** The chat's agent, which the composer's model chip names before the model. */
export const NativeChatChipAgentContext = createContext<string | null>(null)
