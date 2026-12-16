import type { AgentModeDiffSummary, AgentModeRouteDiff } from './agent-mode-architect-types'
import type { AgentModeEndpoint, AgentModeProfile, AgentModeRouteRule } from './agent-mode-types'

function endpointKey(endpoint: AgentModeEndpoint | null | undefined): string {
  return endpoint
    ? [endpoint.agent, endpoint.model.trim(), endpoint.effort, endpoint.ultracode !== false].join(
        '|'
      )
    : 'none'
}

function changedRouteFields(before: AgentModeRouteRule, after: AgentModeRouteRule): string[] {
  const fields: string[] = []
  const compare = (field: string, left: unknown, right: unknown) => {
    if (left !== right) {
      fields.push(field)
    }
  }
  compare('label', before.label, after.label)
  compare('when', before.when, after.when)
  compare('instructions', before.instructions, after.instructions)
  compare('permissionScope', before.permissionScope, after.permissionScope)
  compare('enabled', before.enabled, after.enabled)
  compare('agent', before.endpoint.agent, after.endpoint.agent)
  compare('model', before.endpoint.model.trim(), after.endpoint.model.trim())
  compare('effort', before.endpoint.effort, after.endpoint.effort)
  compare('ultracode', before.endpoint.ultracode !== false, after.endpoint.ultracode !== false)
  compare('fallback', endpointKey(before.fallback), endpointKey(after.fallback))
  return fields
}

/** What `after` changes relative to `before` (null: everything is new), route by route. */
export function computeAgentModeDiff(
  before: AgentModeProfile | null,
  after: AgentModeProfile
): AgentModeDiffSummary {
  const routes: AgentModeRouteDiff[] = []
  const beforeById = new Map(before?.routes.map((route) => [route.id, route]))
  const afterIds = new Set(after.routes.map((route) => route.id))
  for (const route of after.routes) {
    const previous = beforeById.get(route.id)
    if (!previous) {
      routes.push({ kind: 'added', routeId: route.id, label: route.label, after: route })
      continue
    }
    const changedFields = changedRouteFields(previous, route)
    if (changedFields.length > 0) {
      routes.push({
        kind: 'modified',
        routeId: route.id,
        label: route.label,
        before: previous,
        after: route,
        changedFields
      })
    }
  }
  for (const route of before?.routes ?? []) {
    if (!afterIds.has(route.id)) {
      routes.push({ kind: 'removed', routeId: route.id, label: route.label, before: route })
    }
  }
  const guardrailsChanged =
    before !== null &&
    (Object.keys(after.guardrails) as (keyof AgentModeProfile['guardrails'])[]).some(
      (key) => before.guardrails[key] !== after.guardrails[key]
    )
  return {
    metaChanged:
      before === null || before.name !== after.name || before.description !== after.description,
    frontDeskChanged:
      before === null || endpointKey(before.frontDesk) !== endpointKey(after.frontDesk),
    checkInChanged:
      before !== null &&
      (before.supervisorCheckInMinutes ?? 5) !== (after.supervisorCheckInMinutes ?? 5),
    guardrailsChanged,
    routes
  }
}

/** True when the diff would change nothing the user could see. */
export function isEmptyAgentModeDiff(diff: AgentModeDiffSummary): boolean {
  return (
    !diff.metaChanged &&
    !diff.frontDeskChanged &&
    !diff.checkInChanged &&
    !diff.guardrailsChanged &&
    diff.routes.length === 0
  )
}
