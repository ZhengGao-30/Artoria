import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

export const AgentModesAiAssistParams = lazyZodSchema(() =>
  z.object({
    request: z.unknown()
  })
)

export const AgentModesCancelAiAssistParams = lazyZodSchema(() =>
  z.object({
    requestId: z.string().min(1)
  })
)
