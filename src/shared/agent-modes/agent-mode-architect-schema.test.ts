import { describe, expect, it } from 'vitest'
import { createDefaultAgentModesSettings, getBuiltInAgentMode } from './agent-mode-presets'
import {
  applyModeArchitectPatch,
  computeAgentModeDiff,
  extractArchitectJson,
  mergeProposedModeIntoSettings,
  parseAgentModeArchitectRequest,
  parseArchitectModeOutput,
  parseRouteCompletionOutput
} from './agent-mode-architect-schema'
import { MAX_AGENT_MODES, MAX_ROUTES_PER_MODE } from './agent-mode-settings-sanitizer'
import type { AgentModeProfile } from './agent-mode-types'

const research = getBuiltInAgentMode('research')!
const fixedId = () => 'abc123ffff'

describe('extractArchitectJson', () => {
  it('reads fenced and bare JSON, and rejects malformed answers without throwing', () => {
    expect(
      extractArchitectJson('Sure!\n```json\n{"reply":"hi","mode":{"routes":[]}}\n```')
    ).toEqual({
      reply: 'hi',
      mode: { routes: [] }
    })
    expect(extractArchitectJson('noise {"a":"brace } inside","b":{"c":1}} tail')).toEqual({
      a: 'brace } inside',
      b: { c: 1 }
    })
    expect(extractArchitectJson('{"mode": {"routes": [')).toBeNull()
    expect(extractArchitectJson('no json here')).toBeNull()
    expect(extractArchitectJson('[1,2,3]')).toBeNull()
    expect(parseArchitectModeOutput('{"reply":"x"}')).toMatchObject({ ok: false })
    expect(parseArchitectModeOutput('```json\n{oops}\n```')).toMatchObject({ ok: false })
    expect(parseRouteCompletionOutput('{"when":"","instructions":""}')).toMatchObject({ ok: false })
    // Stray braces and small examples in prose never hide the real answer.
    const answer = parseArchitectModeOutput(
      'See {below; defaults stay {} here.\n{"reply":"ok","mode":{"name":"Lab","routes":[]}}'
    )
    expect(answer.ok && answer.candidate.name).toBe('Lab')
  })
})

describe('parseAgentModeArchitectRequest', () => {
  it('drops advisors outside the tool-free allowlist and rejects malformed payloads', () => {
    const parsed = parseAgentModeArchitectRequest({
      kind: 'edit-mode',
      requestId: 'r1',
      mode: research,
      instruction: 'make audits read-only',
      availableAgents: ['claude'],
      advisor: { agent: 'codex', model: 'gpt' }
    })
    expect(parsed.ok).toBe(true)
    expect(parsed.ok && parsed.request.advisor).toBeUndefined()
    expect(parseAgentModeArchitectRequest({ kind: 'edit-mode', requestId: 'r' }).ok).toBe(false)
    expect(parseAgentModeArchitectRequest({ kind: 'rm -rf', requestId: 'r' }).ok).toBe(false)
  })
})

describe('applyModeArchitectPatch', () => {
  it('never lets AI output move a built-in identity, and new teams are always custom', () => {
    const edited = applyModeArchitectPatch({
      base: research,
      candidate: { name: 'Hijacked', routes: [{ id: 'frontier-research', label: 'Survey' }] },
      target: 'edit',
      availableAgents: ['claude', 'antigravity']
    }).mode
    expect(edited).toMatchObject({ id: 'research', kind: 'research', builtIn: true })
    expect(edited.name).toBe(research.name)

    const fresh = applyModeArchitectPatch({
      base: research,
      candidate: { name: 'Protein Lab', routes: [{ label: 'Survey' }] },
      target: 'new-custom',
      availableAgents: ['claude'],
      createId: fixedId
    }).mode
    expect(fresh).toMatchObject({ id: 'custom-protein-lab-abc123', kind: 'custom', builtIn: false })
  })

  it('replaces unknown agents with an allowed one, keeps least privilege, and caps routes', () => {
    const { mode, notes } = applyModeArchitectPatch({
      base: null,
      candidate: {
        name: 'Quant',
        frontDesk: { agent: 'evil-agent' },
        routes: Array.from({ length: MAX_ROUTES_PER_MODE + 5 }, (_, i) => ({
          label: `Role ${i}`,
          permissionScope: i === 0 ? 'root' : 'workspace-write',
          endpoint: {
            agent: i === 1 ? 'claude' : 'rm -rf /',
            model: i === 2 ? 'gpt-5.5' : 'bad; rm'
          }
        }))
      },
      target: 'new-custom',
      availableAgents: ['claude', 'antigravity'],
      createId: fixedId
    })
    expect(mode.frontDesk.agent).toBe('antigravity')
    expect(mode.routes).toHaveLength(MAX_ROUTES_PER_MODE)
    expect(mode.routes[0].permissionScope).toBe('read-only')
    expect(mode.routes[0].endpoint).toMatchObject({ agent: 'antigravity', model: '' })
    expect(mode.routes[1].endpoint.agent).toBe('claude')
    // A model named for a rejected agent never rides onto the fallback agent.
    expect(mode.routes[2].endpoint).toMatchObject({ agent: 'antigravity', model: '' })
    expect(new Set(mode.routes.map((route) => route.id)).size).toBe(MAX_ROUTES_PER_MODE)
    expect(
      mode.quickActions.every((action) => mode.routes.some((r) => r.id === action.routeId))
    ).toBe(true)
    expect(notes.length).toBeGreaterThan(0)
  })

  it('never gives a new route the id of an existing one', () => {
    const routes = research.routes.map((route, i) => ({ ...route, id: `route-${i + 1}` }))
    const base = {
      ...research,
      id: 'custom-lab-1',
      kind: 'custom' as const,
      builtIn: false,
      routes
    }
    const { mode } = applyModeArchitectPatch({
      base,
      // The new route's id slugs to nothing, so it falls back to the positional `route-1`.
      candidate: { routes: [{ id: '审稿', label: '审稿' }, { id: 'route-1' }] },
      target: 'new-custom',
      availableAgents: ['claude']
    })
    expect(routes.some((route) => route.id === mode.routes[0].id)).toBe(false)
    expect(mode.routes[1]).toEqual(routes[0])
  })
})

describe('computeAgentModeDiff', () => {
  it('reports added, modified and removed routes by id', () => {
    const after: AgentModeProfile = {
      ...research,
      routes: [
        { ...research.routes[0], permissionScope: 'workspace-write' },
        ...research.routes.slice(2),
        { ...research.routes[1], id: 'new-route', label: 'New' }
      ]
    }
    const diff = computeAgentModeDiff(research, after)
    expect(diff.routes).toEqual([
      expect.objectContaining({
        kind: 'modified',
        routeId: 'frontier-research',
        changedFields: ['permissionScope']
      }),
      expect.objectContaining({ kind: 'added', routeId: 'new-route' }),
      expect.objectContaining({ kind: 'removed', routeId: 'idea-generation' })
    ])
    expect(diff.metaChanged).toBe(false)
  })
})

describe('mergeProposedModeIntoSettings', () => {
  it('refuses a new team once the mode cap is full instead of evicting one', () => {
    const settings = createDefaultAgentModesSettings()
    const filler = Array.from({ length: MAX_AGENT_MODES - settings.modes.length }, (_, i) => ({
      ...research,
      id: `custom-filler-${i}`,
      kind: 'custom' as const,
      builtIn: false
    }))
    const full = { ...settings, modes: [...settings.modes, ...filler] }
    expect(mergeProposedModeIntoSettings(full, { ...filler[0], id: 'custom-new-1' })).toEqual({
      ok: false,
      error: 'mode-limit'
    })
    const replaced = mergeProposedModeIntoSettings(full, { ...filler[0], name: 'Renamed' })
    expect(replaced.ok && replaced.mode.name).toBe('Renamed')
  })
})
