import { MAX_ID, MAX_QUICK_ACTIONS, MAX_SHORT_TEXT } from './agent-mode-settings-sanitizer'
import type { AgentModeQuickAction, AgentModeRouteRule } from './agent-mode-types'

/** Agent-free wording, so a later route edit never leaves the action naming a stale model. */
export function quickActionPromptForRoute(route: AgentModeRouteRule, locale?: string): string {
  return locale?.toLowerCase().startsWith('zh')
    ? `请按当前舱的分工协议，通过「${route.label}」环节处理我接下来描述的任务；Worker 完成后请用人话向我汇报结果。`
    : `Following this bay's division of labor, route my next task through "${route.label}" and report the worker's results back to me in plain language.`
}

/** Keeps actions whose route still exists, drops orphans, and adds one per route that has none. */
export function syncQuickActions(
  existing: readonly AgentModeQuickAction[],
  routes: readonly AgentModeRouteRule[],
  locale?: string
): AgentModeQuickAction[] {
  const routeIds = new Set(routes.map((route) => route.id))
  const kept = existing.filter((action) => !action.routeId || routeIds.has(action.routeId))
  const covered = new Set(kept.map((action) => action.routeId).filter(Boolean))
  const usedIds = new Set(kept.map((action) => action.id))
  const added: AgentModeQuickAction[] = []
  for (const route of routes) {
    if (covered.has(route.id)) {
      continue
    }
    let id = `qa-${route.id}`.slice(0, MAX_ID - 4)
    for (let n = 2; usedIds.has(id); n++) {
      id = `${`qa-${route.id}`.slice(0, MAX_ID - 4)}-${n}`
    }
    usedIds.add(id)
    added.push({
      id,
      label: route.label.slice(0, MAX_SHORT_TEXT),
      routeId: route.id,
      prompt: quickActionPromptForRoute(route, locale)
    })
  }
  return [...kept, ...added].slice(0, MAX_QUICK_ACTIONS)
}
