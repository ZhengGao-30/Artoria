import { brandAppName } from '../brand/brand-config'
import { ORCA_CLI_SHELL_LAUNCHER } from '../cli/orca-cli-display-command'
import { isTuiAgent } from '../agent-launch/catalog/tui-agent-config'
import {
  checkAgentLaunchModelPreferences,
  isStructuredOnlyWorkerLaunchPreferences
} from '../agent-launch/choices/agent-launch-model-preferences'
import type {
  AgentModeEndpoint,
  AgentModePermissionScope,
  AgentModeProfile,
  AgentModeRouteRule
} from './agent-mode-types'

export type ResolvedRouteEndpoint = {
  endpoint: AgentModeEndpoint
  usedFallback: boolean
  unavailablePrimary?: string
}

/** Where the compiled protocol's agent runs; picks the CLI launcher spelling that host's shell understands. */
export type AgentModeCompileTarget = {
  hostPlatform?: NodeJS.Platform
}

const PERMISSION_POLICY: Record<AgentModePermissionScope, string> = {
  'read-only': 'Read-only inspection and .research/ markdown notes; do not modify source files.',
  'plot-and-preview':
    'May create/edit plotting scripts, figure assets, or standalone preview HTML (.orca/motion-preview.html) only; do not modify core logic.',
  'workspace-write':
    'Full workspace edit & test execution access within the assigned task worktree.',
  full: 'Full autonomous workspace & command execution access within the assigned task worktree.'
}

const FENCED_SCOPES: ReadonlySet<AgentModePermissionScope> = new Set([
  'read-only',
  'plot-and-preview'
])

/** Background workers cannot answer permission prompts, so narrow scopes are fenced by spec and verified after. */
function permissionFenceLine(scope: AgentModePermissionScope): string | null {
  return FENCED_SCOPES.has(scope)
    ? `- Permission Fence (mandatory): Begin this worker's spec file with a \`[PERMISSION FENCE: ${scope}]\` header that restates the scope above. Right before dispatching, record a baseline with \`git status --short\` and \`git diff --stat\` in the worker's worktree; when it reports \`worker_done\`, run both again and confirm it changed no files outside this scope since that baseline before relaying results. Flag any out-of-scope change to the user and ask before reverting it; never revert changes that already existed at the baseline.`
    : null
}

// Opaque provider ids only; anything a shell could split or expand is left to the agent's own config.
const SHELL_SAFE_MODEL_ID = /^[\w.:/@+-]+$/

export function resolveRouteEndpoint(
  route: AgentModeRouteRule,
  installedAgents?: readonly string[]
): ResolvedRouteEndpoint {
  if (!installedAgents || installedAgents.includes(route.endpoint.agent)) {
    return { endpoint: route.endpoint, usedFallback: false }
  }
  if (route.fallback && installedAgents.includes(route.fallback.agent)) {
    return {
      endpoint: route.fallback,
      usedFallback: true,
      unavailablePrimary: route.endpoint.agent
    }
  }
  return {
    endpoint: route.fallback ?? route.endpoint,
    usedFallback: Boolean(route.fallback),
    unavailablePrimary: route.endpoint.agent
  }
}

/** Structured chat session options for an endpoint: preserves `model`, enables Claude `ultracode`
 *  when checked, and carries non-default thinking effort (omitting unsupported providers like `gemini`). */
export function effectiveStructuredEndpointOptions(
  endpoint: AgentModeEndpoint
): Record<string, string> {
  const model = endpoint.model.trim()
  let effort: string | undefined
  if (endpoint.agent === 'claude' && endpoint.ultracode === true) {
    effort = 'ultracode'
  } else if (endpoint.effort !== 'default' && endpoint.agent !== 'gemini') {
    effort = endpoint.effort
  }
  return {
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {})
  }
}

/** The `--model`/`--effort` pair worker-start accepts for this endpoint, or the subset it accepts; validated
 *  by the same catalog check the CLI runs, so a generated command is never refused for its preferences. */
export function acceptedWorkerLaunchPreferences(endpoint: AgentModeEndpoint): {
  model?: string
  effort?: string
} {
  const model = endpoint.model.trim()
  const agent = endpoint.agent
  if (!model || !SHELL_SAFE_MODEL_ID.test(model) || !isTuiAgent(agent)) {
    return {}
  }
  const effort =
    endpoint.effort === 'default'
      ? agent === 'claude' && endpoint.ultracode === true
        ? 'xhigh'
        : undefined
      : endpoint.effort
  const check = (withEffort: string | undefined) =>
    !(
      'refusal' in
      checkAgentLaunchModelPreferences({
        agent,
        surface: 'terminal',
        model,
        ...(withEffort ? { effort: withEffort } : {})
      })
    )
  if (effort && check(effort)) {
    return { model, effort }
  }
  return check(undefined) ? { model } : {}
}

export type EndpointLaunchPreferenceMode =
  | 'default'
  | 'cli-full'
  | 'cli-model-only'
  | 'effort-spec-only'
  | 'chat-only'
  | 'model-spec-only'

/** Summarizes whether an endpoint's model/effort travel as CLI flags or protocol-only instructions. */
export function describeEndpointLaunchPreferences(endpoint: AgentModeEndpoint): {
  accepted: { model?: string; effort?: string }
  mode: EndpointLaunchPreferenceMode
} {
  const accepted = acceptedWorkerLaunchPreferences(endpoint)
  const hasModel = Boolean(endpoint.model.trim())
  const hasEffort = endpoint.effort !== 'default'
  if (!hasModel && !hasEffort) {
    return { accepted, mode: 'default' }
  }
  if (!hasModel && hasEffort) {
    return { accepted, mode: 'effort-spec-only' }
  }
  if (accepted.model) {
    return {
      accepted,
      mode: !hasEffort || accepted.effort ? 'cli-full' : 'cli-model-only'
    }
  }
  if (isTuiAgent(endpoint.agent) && isStructuredOnlyWorkerLaunchPreferences(endpoint.agent)) {
    return { accepted, mode: 'chat-only' }
  }
  return { accepted, mode: 'model-spec-only' }
}

/**
 * `extraFlags` is the seam for per-dispatch choices; leave out `--account` so worker-start picks by quota.
 * Callers pass only flags worker-start already accepts.
 */
export function formatWorkerStartCommand(
  endpoint: AgentModeEndpoint,
  target: AgentModeCompileTarget & { standing?: true } = {},
  extraFlags: readonly string[] = []
): string {
  const launcher = target.hostPlatform === 'win32' ? 'orca' : ORCA_CLI_SHELL_LAUNCHER
  const { model, effort } = acceptedWorkerLaunchPreferences(endpoint)
  return [
    `${launcher} orchestration worker-start`,
    // A bot's `current` is its own home folder, so standing skills start workers on the project.
    target.standing ? '--worktree new-child --repo <project>' : '--worktree current',
    `--agent ${endpoint.agent}`,
    // PowerShell reads a bare `@name` as splatting; single quotes are literal in POSIX shells too.
    ...(model ? [`--model ${model.startsWith('@') ? `'${model}'` : model}`] : []),
    ...(effort ? [`--effort ${effort}`] : []),
    ...extraFlags,
    '--spec-file <spec-path>'
  ].join(' ')
}

function buildGuardrailLines(mode: AgentModeProfile): string[] {
  const lines: string[] = []
  if (mode.guardrails.singleFrontDeskOnly) {
    lines.push(
      '- Single Front-Desk Rule: The user only talks to you. Never ask the user to switch tabs or talk directly to worker models. Translate worker outputs, errors, and diffs into clear, natural human language.'
    )
  }
  if (mode.guardrails.blockIdeatorCoreCodeEdits) {
    lines.push(
      '- Ideator Isolation: Keep ideation/research models out of core training/experiment source code; limit them to read-only exploration, `.research/` notes, or plotting/preview scripts.'
    )
  }
  if (mode.guardrails.failFastResearchCode) {
    lines.push(
      '- Fail-Fast Research Code: Forbid silent `try/except` swallowing, dummy tensor fallbacks, hardcoded metrics, or defensive security boilerplate in experiment code. Surface shape/gradient/runtime errors immediately and verify with a small-scale sanity check.'
    )
  }
  if (mode.guardrails.requireSpecApprovalBeforeCode) {
    lines.push(
      '- Spec Gate: Before dispatching heavy implementation, write a concise, unambiguous Spec (files, tensor/API contracts, verification checks) and confirm with the user.'
    )
  }
  if (mode.guardrails.independentAuditBeforeRun) {
    lines.push(
      '- Independent Anti-Trap Audit: Never let the coding session audit its own work. Dispatch a fresh independent audit worker on `git diff` before launching long GPU runs.'
    )
  }
  if (mode.guardrails.interactiveMotionPreviewLoop) {
    lines.push(
      '- Interactive Motion Preview Loop: For frontend UI/motion tasks, ask 2-3 concise preference questions first, have the motion sampler worker generate `.orca/motion-preview.html` with 3-4 live interactive styles, let the user preview and pick a style, then lock those tokens before writing production UI code.'
    )
  }
  return lines
}

export function compileAgentModePrompt(
  mode: AgentModeProfile,
  options?: AgentModeCompileTarget & {
    installedAgents?: readonly string[]
    userGoal?: string
    quickActionPrompt?: string
    /** Standing instructions (a skill file) rather than a session's first message. */
    standing?: true
    /** Main-process structured session system prompt injected automatically for bound workspaces. */
    systemPrompt?: true
  }
): string {
  const activeRoutes = mode.routes.filter((route) => route.enabled)
  const frontDeskModel = mode.frontDesk.model.trim() || 'default'
  const frontDeskUltracode = mode.frontDesk.ultracode !== false ? 'on' : 'off'
  const checkInMinutes = mode.supervisorCheckInMinutes ?? 5
  const lines: string[] = [
    `# Active ${brandAppName()} Mode: ${mode.name} [${mode.kind}]`,
    mode.description,
    '',
    '## Front-Desk Identity',
    `- Lead Agent: \`${mode.frontDesk.agent}\` (model: \`${frontDeskModel}\`, thinking effort: \`${mode.frontDesk.effort}\`, ultracode: \`${frontDeskUltracode}\`)`,
    '- Act as the sole human-facing coordinator, translator, and summarizer.',
    `- Workbench Identity: You are operating inside **${brandAppName()}** (the user's custom multi-agent workbench). Always refer to this application as **${brandAppName()}**, never as "Orca" (the internal background orchestration CLI is still invoked as \`orca\`).`,
    ...(options?.systemPrompt
      ? [
          '- Strict Adherence: This workspace is bound to this mode. Always follow the exact Front-Desk identity, Specialist Routing Table, permission scopes, and Mode Guardrails below. Never invent alternative role matrices or assign a specialist to work forbidden by its permission scope.',
          '- Real Delegation: When a user request matches a specialist route below, write a spec file and dispatch a background worker with its exact Dispatch Command, then translate its output into clear human language.'
        ]
      : []),
    '',
    '## Specialist Routing Table',
    '- Write each worker spec to a file and dispatch with the route command. `--model`/`--effort` appear only where the CLI accepts them; otherwise the worker runs its own configured model or chat seed, so state the intended effort/ultracode in the spec.',
    "- Hard Model Lock: Every specialist route's `--agent` and `--model` are strictly locked by the user's Bay Formation. Always execute the route's exact Dispatch Command verbatim—never omit `--model`, downgrade, or substitute another sub-model or alias.",
    '- Auto-Report Back: Every worker spec MUST require the worker to call `orca orchestration send --type worker_done --subject "<short status>" --body "<metrics, findings, changed files>" --task-id <task-id> --dispatch-id <dispatch-id> --outcome succeeded` before stopping. Whenever any worker report (`worker_done`, status, or stop notice) arrives, proactively inspect the results and immediately report back to the user in clear human language without waiting to be asked.',
    ...(checkInMinutes > 0
      ? [
          `- Periodic Progress Review: Automated supervisor check-ins run every ${checkInMinutes} minute(s) while background workers are active. On every check-in, inspect running workers (\`orca orchestration check\` / \`worker-show\`), unblock or correct any stalled or off-spec worker, and summarize concrete progress for the user.`
        ]
      : []),
    ...(options?.standing
      ? []
      : [
          '- Accounts: leave `--account` off so Claude/Codex/Gemini workers each start on a different saved account, the one with the fewest workers first, then the most quota left (when Auto-dispatch is on), and stay on it; chats follow the account the user selected; add `--account <id|email>` only if the user explicitly names an account.',
          '- Concurrent Multi-Account Fan-Out: Whenever the user asks to run tasks concurrently / in parallel / split across multiple accounts ("并发", "并行", "多账号一起开工"), decompose the request into independent non-overlapping subtasks (disjoint files or `--worktree new-child`) and dispatch multiple `orca orchestration worker-start` workers in parallel in the same turn. Leave `--account` omitted (or `--account auto`) so Artoria spreads each concurrent worker onto a distinct saved account automatically; pass `--account <id|email>` only when the user names a specific account.'
        ]),
    ''
  ]

  if (activeRoutes.length === 0) {
    lines.push(
      '- No specialist worker routes enabled; handle tasks directly in the Front-Desk session.'
    )
  } else {
    for (const route of activeRoutes) {
      const resolved = resolveRouteEndpoint(route, options?.installedAgents)
      const modelLabel = resolved.endpoint.model.trim() || 'default'
      const endpointUltracode = resolved.endpoint.ultracode !== false ? 'on' : 'off'
      const fallbackNote = resolved.usedFallback
        ? ` (auto-fallback from unavailable \`${resolved.unavailablePrimary}\`)`
        : route.fallback
          ? ` | fallback: \`${route.fallback.agent}\` (${route.fallback.model.trim() || 'default'}, effort=${route.fallback.effort}, ultracode=${route.fallback.ultracode !== false ? 'on' : 'off'})`
          : ''
      const fence = permissionFenceLine(route.permissionScope)
      lines.push(
        `### ${route.label} (\`${route.id}\`)`,
        `- When: ${route.when || 'On matching request.'}`,
        `- Target: \`${resolved.endpoint.agent}\` | model: \`${modelLabel}\` | effort: \`${resolved.endpoint.effort}\` | ultracode: \`${endpointUltracode}\`${fallbackNote}`,
        `- Permission Scope: \`${route.permissionScope}\` — ${PERMISSION_POLICY[route.permissionScope]}`,
        ...(fence ? [fence] : []),
        `- Dispatch Command: \`${formatWorkerStartCommand(resolved.endpoint, { hostPlatform: options?.hostPlatform, ...(options?.standing ? { standing: true } : {}) })}\``,
        `- Instructions: ${route.instructions || 'Follow task spec and report evidence back to Front-Desk.'}`,
        ''
      )
    }
  }

  const guardrails = buildGuardrailLines(mode)
  if (guardrails.length > 0) {
    lines.push('## Mode Guardrails', ...guardrails, '')
  }

  if (options?.quickActionPrompt?.trim()) {
    lines.push('## Requested Action', options.quickActionPrompt.trim(), '')
  }
  if (options?.userGoal?.trim()) {
    lines.push('## User Goal', options.userGoal.trim(), '')
  } else if (!options?.quickActionPrompt?.trim() && !options?.standing && !options?.systemPrompt) {
    lines.push(
      '## Start',
      "Reply with a one-line acknowledgement in the user's language, then wait for their request.",
      ''
    )
  }

  return lines.join('\n').trim()
}
