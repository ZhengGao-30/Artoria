// Pure, locale-aware Front-Desk prompts for the Duty Desk; they always describe the route as configured now.
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import type {
  AgentModePermissionScope,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'

const WHEN_SUMMARY_MAX = 160
const INSTRUCTIONS_SUMMARY_MAX = 240

export function concisePermissionText(scope: AgentModePermissionScope, isZh: boolean): string {
  switch (scope) {
    case 'read-only':
      return isZh ? '只读' : 'Read-only'
    case 'plot-and-preview':
      return isZh ? '画图/预览' : 'Plots'
    case 'workspace-write':
      return isZh ? '改代码' : 'Write'
    case 'full':
      return isZh ? '完全权限' : 'Full'
  }
}

function summarize(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat
}

/** The preset's goal text names the preset's agent, so it only fits while the route still runs that agent and model. */
function routeMatchesPreset(
  route: AgentModeRouteRule,
  presetRoute: AgentModeRouteRule | null
): boolean {
  return (
    presetRoute !== null &&
    presetRoute.endpoint.agent === route.endpoint.agent &&
    presetRoute.endpoint.model.trim() === route.endpoint.model.trim()
  )
}

export type RouteDispatchPromptInput = {
  modeTitle: string
  route: AgentModeRouteRule
  agentLabel: string
  permissionText: string
  /** The built-in preset's route with the same id, or null for custom routes and modes. */
  presetRoute: AgentModeRouteRule | null
  quickActionPrompt?: string | null
  /** The configured primary agent when it is turned off and `route` already carries its fallback. */
  unavailablePrimaryLabel?: string
  preferCjk: boolean
}

export function buildRouteDispatchPrompt(input: RouteDispatchPromptInput): string {
  const { modeTitle, route, agentLabel, permissionText, presetRoute, preferCjk } = input
  const routeTitle = splitBilingualLabel(route.label, preferCjk).primary
  const model = route.endpoint.model.trim()
  const ultracodeOn = route.endpoint.ultracode !== false
  const when = summarize(route.when, WHEN_SUMMARY_MAX)
  const instructions = summarize(route.instructions, INSTRUCTIONS_SUMMARY_MAX)
  const goal =
    input.quickActionPrompt?.trim() && routeMatchesPreset(route, presetRoute)
      ? summarize(input.quickActionPrompt, INSTRUCTIONS_SUMMARY_MAX)
      : ''

  if (preferCjk) {
    return [
      `请按当前「${modeTitle}」的严格分工协议，立即通过「${routeTitle}」环节（\`${route.id}\`）启动后台 Worker 协作执行。`,
      `该环节的实时配置：智能体 ${agentLabel}，子模型 ${model || '默认'}，思考深度 ${route.endpoint.effort}，Ultracode ${ultracodeOn ? '开启' : '关闭'}，权限 ${permissionText}。`,
      input.unavailablePrimaryLabel
        ? `（主智能体 ${input.unavailablePrimaryLabel} 已停用，按该环节的兜底配置派发。）`
        : '',
      when ? `何时路由：${when}` : '',
      instructions ? `角色说明：${instructions}` : '',
      goal ? `任务目标参考：${goal}` : '',
      model
        ? `子模型硬锁要求：必须严格锁死调用子模型 \`${model}\`（严禁替换成其他型号或省略 \`--model ${model}\`）。`
        : '',
      `请务必使用该环节的 Dispatch Command 派发上述配置的智能体与子模型（以当前配置为准，不要改用其他智能体或模型）；Worker 完成后须自觉调用 worker_done 上报，你收到后立刻用人话向我汇报结果。`
    ]
      .filter(Boolean)
      .join('\n')
  }

  return [
    `Following the strict division of labor of the current "${modeTitle}" bay, start a background worker through the "${routeTitle}" route (\`${route.id}\`) now.`,
    `Its live configuration: agent ${agentLabel}, model ${model || 'default'}, thinking effort ${route.endpoint.effort}, Ultracode ${ultracodeOn ? 'on' : 'off'}, permission ${permissionText}.`,
    input.unavailablePrimaryLabel
      ? `(The primary agent ${input.unavailablePrimaryLabel} is turned off, so this uses the route's fallback.)`
      : '',
    when ? `When to route: ${when}` : '',
    instructions ? `Role: ${instructions}` : '',
    goal ? `Goal context: ${goal}` : '',
    model
      ? `Hard Model Lock: Strictly lock and invoke exact model \`${model}\` (never omit \`--model ${model}\` or substitute another model).`
      : '',
    `Dispatch exactly this configured agent and model with the route's Dispatch Command (the current configuration wins; do not switch to another agent or model). The worker must report worker_done when it finishes; as soon as it does, report the results back to me in plain language.`
  ]
    .filter(Boolean)
    .join('\n')
}

export function supervisorReviewPrompt(preferCjk: boolean): string {
  return preferCjk
    ? '请立即巡检当前所有后台 Worker 的运行进度与状态（`orca orchestration check` / `worker-show`）：检查是否有卡死、报错或偏离 Spec 的情况；如有已完成或阶段性结果，请立刻用清晰直白的人话向我汇报。'
    : 'Inspect the progress and state of every background worker now (`orca orchestration check` / `worker-show`): look for stalls, errors or drift from the spec, and report any finished or interim results to me right away in clear, plain language.'
}
