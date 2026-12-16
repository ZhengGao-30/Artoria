import type { ResolvedSourceControlAiGenerationParams } from '../../../shared/source-control/ai/source-control-ai-operation-resolution'
import {
  textGenerationFailureCodeFields,
  type TextGenerationFailureFields
} from '../../../shared/text-generation/text-generation-failure-copy'
import { runGenerationRequest } from '../agent-generation-request'
import { spawnSourceControlAgent } from '../execution/source-control-agent-launch'
import type { CommitMessageGenerationTarget } from '../source-control-text-generation-types'

export type GenerateAgentModeArchitectResult =
  | { success: true; rawOutput: string; agentLabel?: string }
  | ({ success: false; canceled?: boolean } & TextGenerationFailureFields)

/** One tool-free text task: the operation alone forces `toolFree`, whatever the params say. */
export async function generateAgentModeArchitectDraft(input: {
  prompt: string
  params: ResolvedSourceControlAiGenerationParams
  target: CommitMessageGenerationTarget
}): Promise<GenerateAgentModeArchitectResult> {
  const result = await runGenerationRequest({
    params: input.params,
    prompt: input.prompt,
    target: input.target,
    operation: 'agent-mode-architect',
    spawnAgent: spawnSourceControlAgent
  })
  if (!result.success) {
    return {
      success: false,
      error: result.error,
      canceled: result.canceled,
      ...textGenerationFailureCodeFields(result)
    }
  }
  return result.rawOutput.trim()
    ? { success: true, rawOutput: result.rawOutput, agentLabel: result.agentLabel }
    : { success: false, error: `${result.agentLabel ?? input.params.agentId} returned no text.` }
}
