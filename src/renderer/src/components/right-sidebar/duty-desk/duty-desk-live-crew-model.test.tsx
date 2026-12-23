// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setRendererUiLanguage } from '@/i18n/i18n'
import { createDefaultAgentModesSettings } from '../../../../../shared/agent-modes/agent-mode-presets'
import type {
  AgentModeProfile,
  AgentModesGlobalSettings
} from '../../../../../shared/agent-modes/agent-mode-types'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type { ClaudeManagedAccount } from '../../../../../shared/agent-accounts/managed-account-types'
import type {
  AccountSlotSettings,
  AccountSlotUsage
} from '../../status-bar/accounts/account-slot-order'
import { buildRouteDispatchPrompt } from './duty-desk-dispatch-prompt'
import {
  formatLiveCrewModelBadge,
  resolveLiveCrewAccountSlot,
  resolveLiveCrewRawModel
} from './duty-desk-model-label'

type MockDutyDeskStoreState = {
  activeWorktreeId: string | null
  activeRepoId: string | null
  settings: (AgentModesGlobalSettings & { animeDecorations?: boolean } & AccountSlotSettings) | null
  rateLimits?: AccountSlotUsage
  agentStatusByPaneKey: Map<string, AgentStatusEntry>
  unifiedTabsByWorktree: Record<string, { id: string; entityId?: string }[]>
  activateTab: (tabId: string, opts?: { worktreeId?: string }) => void
  setActiveTab: (tabId: string) => void
}

const { mockStoreHolder } = vi.hoisted(
  (): { mockStoreHolder: { state: MockDutyDeskStoreState } } => ({
    mockStoreHolder: {
      state: {
        activeWorktreeId: 'repo-1::C:\\work\\artoria',
        activeRepoId: 'repo-1',
        settings: {
          animeDecorations: false
        },
        agentStatusByPaneKey: new Map(),
        unifiedTabsByWorktree: {},
        activateTab: () => undefined,
        setActiveTab: () => undefined
      }
    }
  })
)

vi.mock('@/store', () => ({
  useAppStore: Object.assign(
    <T,>(selector: (state: MockDutyDeskStoreState) => T): T => selector(mockStoreHolder.state),
    {
      getState: (): MockDutyDeskStoreState => mockStoreHolder.state
    }
  )
}))

import { DutyDeskLiveCrew } from './DutyDeskLiveCrew'

afterEach(() => {
  cleanup()
})

function buildCustomMode(): AgentModeProfile {
  const base = createDefaultAgentModesSettings().modes[0]
  return {
    ...base,
    frontDesk: {
      agent: 'antigravity',
      model: 'gemini-4-carbon',
      effort: 'xhigh',
      ultracode: true
    },
    routes: [
      {
        id: 'literature-survey',
        label: 'Literature Survey (文献调研)',
        when: 'Survey papers',
        endpoint: {
          agent: 'claude',
          model: 'claude-opus-5-6',
          effort: 'xhigh',
          ultracode: true
        },
        fallback: null,
        permissionScope: 'read-only',
        instructions: 'Survey prior work.',
        enabled: true
      },
      {
        id: 'hypothesis-ideation',
        label: 'Hypothesis Ideation (思路推演)',
        when: 'Brainstorm architecture ideas',
        endpoint: {
          agent: 'claude',
          model: 'claude-fable-5-2',
          effort: 'xhigh',
          ultracode: false
        },
        fallback: null,
        permissionScope: 'read-only',
        instructions: 'Explore hypotheses.',
        enabled: true
      },
      {
        id: 'core-audit',
        label: 'Anti-Trap Audit (独立防坑审计)',
        when: 'Audit diffs',
        endpoint: {
          agent: 'codex',
          model: 'gpt-6.3-astra',
          effort: 'xhigh',
          ultracode: true
        },
        fallback: null,
        permissionScope: 'read-only',
        instructions: 'Audit git diff.',
        enabled: true
      }
    ]
  }
}

function makeStatusEntry(
  overrides: Partial<AgentStatusEntry> & { paneKey: string }
): AgentStatusEntry {
  return {
    state: 'working',
    prompt: 'Execute task',
    updatedAt: 1_000,
    stateStartedAt: 900,
    stateHistory: [],
    worktreeId: 'repo-1::C:\\work\\artoria',
    tabId: `tab-${overrides.paneKey}`,
    ...overrides
  }
}

describe('formatLiveCrewModelBadge', () => {
  it('formats Claude Opus, Fable, Sonnet, and Haiku model IDs and aliases', () => {
    expect(formatLiveCrewModelBadge('claude-opus-5-6')).toBe('Opus 5.6')
    expect(formatLiveCrewModelBadge('magpie/copilot/claude-opus-5-6:high')).toBe('Opus 5.6')
    expect(formatLiveCrewModelBadge('claude-opus-5-5')).toBe('Opus 5.5')
    expect(formatLiveCrewModelBadge('claude-opus-4-6-20250514')).toBe('Opus 4.6')
    expect(formatLiveCrewModelBadge('opus')).toBe('Opus')

    expect(formatLiveCrewModelBadge('claude-fable-5-2')).toBe('Fable 5.2')
    expect(formatLiveCrewModelBadge('claude-fable-5-1')).toBe('Fable 5.1')
    expect(formatLiveCrewModelBadge('fable')).toBe('Fable')

    expect(formatLiveCrewModelBadge('claude-sonnet-5-6')).toBe('Sonnet 5.6')
    expect(formatLiveCrewModelBadge('claude-sonnet-5-5')).toBe('Sonnet 5.5')
    expect(formatLiveCrewModelBadge('claude-sonnet-4-5')).toBe('Sonnet 4.5')
    expect(formatLiveCrewModelBadge('sonnet')).toBe('Sonnet')

    expect(formatLiveCrewModelBadge('claude-haiku-5-5')).toBe('Haiku 5.5')
    expect(formatLiveCrewModelBadge('claude-haiku-4-5')).toBe('Haiku 4.5')
    expect(formatLiveCrewModelBadge('haiku')).toBe('Haiku')
  })

  it('formats Antigravity / Gemini 4 families, GPT variants, DeepSeek, and unknown slugs', () => {
    expect(formatLiveCrewModelBadge('gemini-4-carbon')).toBe('Gemini Carbon')
    expect(formatLiveCrewModelBadge('gemini-4-carbon-high')).toBe('Gemini Carbon')
    expect(formatLiveCrewModelBadge('gemini-4-neon-xhigh')).toBe('Gemini Neon')
    expect(formatLiveCrewModelBadge('provider/gemini-4-neon:high')).toBe('Gemini Neon')
    expect(formatLiveCrewModelBadge('gemini-4-helium')).toBe('Gemini Helium')
    expect(formatLiveCrewModelBadge('gemini-helium-low')).toBe('Gemini Helium')
    expect(formatLiveCrewModelBadge('gemini-4-hydrogen')).toBe('Gemini Hydrogen')
    expect(formatLiveCrewModelBadge('gemini-pro-orchestrator-neon')).toBe('Orchestrator Neon')
    expect(formatLiveCrewModelBadge('gemini-pro-orchestrator')).toBe('Orchestrator Carbon')
    expect(formatLiveCrewModelBadge('gemini-2.5-pro')).toBe('Gemini 2.5 Pro')
    expect(formatLiveCrewModelBadge('gemini-2.5-flash-lite')).toBe('Gemini 2.5 Flash-Lite')
    expect(formatLiveCrewModelBadge('gemini-3.5-flash-medium')).toBe('Gemini 3.5 Flash')

    expect(formatLiveCrewModelBadge('gpt-6.3-astra')).toBe('GPT-6.3 Astra')
    expect(formatLiveCrewModelBadge('gpt-5.6-sol')).toBe('GPT-5.6 Sol')
    expect(formatLiveCrewModelBadge('gpt-5.2-codex')).toBe('GPT-5.2 Codex')
    expect(formatLiveCrewModelBadge('gpt-5.5')).toBe('GPT-5.5')

    expect(formatLiveCrewModelBadge('deepseek-reasoner')).toBe('DeepSeek R1')
    expect(formatLiveCrewModelBadge('deepseek-chat')).toBe('DeepSeek V3')

    expect(formatLiveCrewModelBadge('')).toBeNull()
    expect(formatLiveCrewModelBadge('   ')).toBeNull()
    expect(formatLiveCrewModelBadge(null)).toBeNull()
    expect(formatLiveCrewModelBadge(undefined)).toBeNull()

    expect(formatLiveCrewModelBadge('qwen3-coder-plus')).toBe('qwen3-coder-plus')
    const truncated = formatLiveCrewModelBadge('custom-enterprise-finetune-v2026-alpha')
    expect(truncated).toBe('custom-enterprise-finet…')
    expect(truncated?.length).toBe(24)
  })
})

describe('resolveLiveCrewRawModel', () => {
  it('prefers direct entry.model and falls back cleanly for Front-Desk and specialist workers', () => {
    const mode = buildCustomMode()

    expect(
      resolveLiveCrewRawModel({ agentType: 'antigravity', model: 'gemini-4-carbon-high' }, mode)
    ).toBe('gemini-4-carbon-high')

    expect(resolveLiveCrewRawModel({ agentType: 'antigravity', model: '' }, mode)).toBe(
      'gemini-4-carbon'
    )

    expect(
      resolveLiveCrewRawModel(
        {
          agentType: 'claude',
          model: undefined,
          orchestration: {
            taskId: 't-1',
            dispatchId: 'd-1',
            displayName: '思路推演 · Hypothesis Ideation'
          }
        },
        mode
      )
    ).toBe('claude-fable-5-2')

    expect(
      resolveLiveCrewRawModel(
        {
          agentType: 'codex',
          model: undefined,
          orchestration: {
            taskId: 't-2',
            dispatchId: 'd-2',
            displayName: 'Background Specialist'
          }
        },
        mode
      )
    ).toBe('gpt-6.3-astra')

    expect(
      resolveLiveCrewRawModel(
        {
          agentType: 'claude',
          model: undefined,
          orchestration: {
            taskId: 't-3',
            dispatchId: 'd-3',
            displayName: 'Unlabeled Worker'
          }
        },
        mode
      )
    ).toBeNull()
  })
})

describe('buildRouteDispatchPrompt hard model lock', () => {
  it('injects strict sub-model hard lock requirements when a route specifies a model', () => {
    const route = buildCustomMode().routes[1]
    const zhPrompt = buildRouteDispatchPrompt({
      modeTitle: '科研模式',
      route,
      agentLabel: 'Claude Code',
      permissionText: '只读',
      presetRoute: null,
      preferCjk: true
    })
    expect(zhPrompt).toContain('必须严格锁死调用子模型 `claude-fable-5-2`')
    expect(zhPrompt).toContain('--model claude-fable-5-2')

    const enPrompt = buildRouteDispatchPrompt({
      modeTitle: 'Research Mode',
      route,
      agentLabel: 'Claude Code',
      permissionText: 'Read-only',
      presetRoute: null,
      preferCjk: false
    })
    expect(enPrompt).toContain('Strictly lock and invoke exact model `claude-fable-5-2`')
    expect(enPrompt).toContain('--model claude-fable-5-2')
  })
})

describe('DutyDeskLiveCrew exact sub-model badges', () => {
  it('renders Gemini Carbon, Opus 5.6, and Fable 5.2 badges visibly across concurrent crew rows', () => {
    const customMode = buildCustomMode()
    const statusMap = new Map<string, AgentStatusEntry>([
      [
        'pane-front',
        makeStatusEntry({
          paneKey: 'pane-front',
          agentType: 'antigravity',
          model: 'gemini-4-carbon-high',
          updatedAt: 3_000
        })
      ],
      [
        'pane-opus',
        makeStatusEntry({
          paneKey: 'pane-opus',
          agentType: 'claude',
          model: 'claude-opus-5-6',
          updatedAt: 2_000,
          orchestration: {
            taskId: 'task-opus',
            dispatchId: 'disp-opus',
            displayName: '文献调研'
          }
        })
      ],
      [
        'pane-fable',
        makeStatusEntry({
          paneKey: 'pane-fable',
          agentType: 'claude',
          model: 'claude-fable-5-2',
          updatedAt: 1_000,
          orchestration: {
            taskId: 'task-fable',
            dispatchId: 'disp-fable',
            displayName: '思路推演'
          }
        })
      ]
    ])

    mockStoreHolder.state = {
      ...mockStoreHolder.state,
      activeWorktreeId: 'repo-1::C:\\work\\artoria',
      activeRepoId: 'repo-1',
      settings: {
        animeDecorations: false,
        agentModes: {
          activeModeId: customMode.id,
          modes: [customMode]
        },
        agentModeProjectBindings: { 'repo-1': customMode.id }
      },
      agentStatusByPaneKey: statusMap
    }

    render(<DutyDeskLiveCrew />)

    const badges = screen.getAllByTestId('duty-desk-live-model-badge')
    expect(badges.map((node) => node.textContent)).toEqual([
      'Gemini Carbon',
      'Opus 5.6',
      'Fable 5.2'
    ])
    expect(badges.map((node) => node.getAttribute('title'))).toEqual([
      'gemini-4-carbon-high',
      'claude-opus-5-6',
      'claude-fable-5-2'
    ])
  })
})

const CLAUDE_ACCOUNTS = ['host', 'research', 'ideation'].map((id): ClaudeManagedAccount => ({
  id,
  email: `${id}@example.test`,
  authMethod: 'subscription-oauth',
  managedAuthPath: '',
  createdAt: 1,
  updatedAt: 1,
  lastAuthenticatedAt: 1
}))
const ACCOUNT_SETTINGS: AccountSlotSettings = {
  claudeManagedAccounts: CLAUDE_ACCOUNTS,
  activeClaudeManagedAccountId: 'host'
}

describe('resolveLiveCrewAccountSlot', () => {
  const worker = { taskId: 't', dispatchId: 'd' }

  it('numbers a row by its own account and never names the email', () => {
    const slot = resolveLiveCrewAccountSlot(
      { agentType: 'claude', accountId: 'research', orchestration: worker },
      ACCOUNT_SETTINGS,
      {},
      true
    )
    expect(slot).toMatchObject({ slotLabel: '账号2', tooltip: '账号2 · Claude Code' })
    expect(JSON.stringify(slot)).not.toContain('@')
  })

  it('leaves a row unnumbered while only one account is saved', () => {
    const settings = { ...ACCOUNT_SETTINGS, claudeManagedAccounts: CLAUDE_ACCOUNTS.slice(0, 1) }
    const entry = { agentType: 'claude', accountId: 'host', orchestration: worker } as const
    expect(resolveLiveCrewAccountSlot(entry, settings, {}, false)?.numbered).toBe(false)
    expect(resolveLiveCrewAccountSlot(entry, ACCOUNT_SETTINGS, {}, false)?.numbered).toBe(true)
  })

  it('assumes the selected account only for this device own chats', () => {
    const slotOf = (entry: Parameters<typeof resolveLiveCrewAccountSlot>[0]) =>
      resolveLiveCrewAccountSlot(entry, ACCOUNT_SETTINGS, {}, false)?.slotLabel ?? null
    expect(slotOf({ agentType: 'claude' })).toBe('Acct 1')
    expect(slotOf({ agentType: 'claude', orchestration: worker })).toBeNull()
    expect(slotOf({ agentType: 'claude', connectionId: 'ssh-1' })).toBeNull()
    expect(slotOf({ agentType: 'claude', accountId: 'removed' })).toBeNull()
    expect(slotOf({ agentType: 'grok' })).toBeNull()
  })

  it('reads Antigravity slots from the usage roster', () => {
    const usage: AccountSlotUsage = {
      antigravityAccounts: [
        { accountId: 'g1', email: 'g1@example.test', active: false, rateLimits: null },
        { accountId: 'g2', email: 'g2@example.test', active: true, rateLimits: null }
      ]
    }
    expect(
      resolveLiveCrewAccountSlot({ agentType: 'antigravity' }, ACCOUNT_SETTINGS, usage, true)
        ?.slotLabel
    ).toBe('账号2')
  })
})

describe('DutyDeskLiveCrew account slot badges', () => {
  function showCrew(states: AgentStatusEntry['state'][]): void {
    const rows = [
      { accountId: 'host', model: 'claude-opus-5-6', displayName: '前台' },
      { accountId: 'research', model: 'claude-opus-5-6', displayName: '文献调研' },
      { accountId: 'ideation', model: 'claude-fable-5-2', displayName: '思路推演' }
    ]
    mockStoreHolder.state = {
      ...mockStoreHolder.state,
      settings: { animeDecorations: false, ...ACCOUNT_SETTINGS },
      rateLimits: {},
      agentStatusByPaneKey: new Map(
        rows.map(({ accountId, model, displayName }, index) => [
          `pane-${accountId}`,
          makeStatusEntry({
            paneKey: `pane-${accountId}`,
            agentType: 'claude',
            state: states[index],
            accountId,
            model,
            updatedAt: 3_000 - index,
            orchestration: { taskId: `t-${index}`, dispatchId: `d-${index}`, displayName }
          })
        ])
      )
    }
  }

  afterEach(() => setRendererUiLanguage('en'))

  it('shows each worker account beside its model, without emails', async () => {
    await setRendererUiLanguage('zh')
    showCrew(['working', 'working', 'working'])
    const { container } = render(<DutyDeskLiveCrew />)
    const rows = [...container.querySelectorAll('.duty-desk-live-row')].map((row) =>
      ['duty-desk-live-account-badge', 'duty-desk-live-model-badge'].map(
        (id) => row.querySelector(`[data-testid="${id}"]`)?.textContent
      )
    )
    expect(rows).toEqual([
      ['账号1', 'Opus 5.6'],
      ['账号2', 'Opus 5.6'],
      ['账号3', 'Fable 5.2']
    ])
    const accountBadge = screen.getAllByTestId('duty-desk-live-account-badge')[1]
    expect(accountBadge.getAttribute('title')).toBe('账号2 · Claude Code')
    expect(accountBadge.nextElementSibling?.getAttribute('data-testid')).toBe(
      'duty-desk-live-model-badge'
    )
    expect(container.innerHTML).not.toContain('@example.test')
    expect(screen.getByTestId('duty-desk-live-parallel-accounts').textContent).toBe('3 账号并发中')
  })

  it('numbers accounts in English for other languages', () => {
    showCrew(['working', 'working', 'done'])
    render(<DutyDeskLiveCrew />)
    expect(screen.getAllByTestId('duty-desk-live-account-badge')[0].textContent).toBe('Acct 1')
    expect(screen.getByTestId('duty-desk-live-parallel-accounts').textContent).toBe(
      '2 accts parallel'
    )
  })

  it('counts a provider with one saved account without numbering it', () => {
    showCrew(['working', 'done', 'done'])
    const codex = { ...CLAUDE_ACCOUNTS[0], id: 'codex-only', managedHomePath: '/codex' }
    mockStoreHolder.state.settings = {
      animeDecorations: false,
      ...ACCOUNT_SETTINGS,
      codexManagedAccounts: [codex]
    }
    mockStoreHolder.state.agentStatusByPaneKey.set(
      'pane-codex',
      makeStatusEntry({
        paneKey: 'pane-codex',
        agentType: 'codex',
        state: 'working',
        accountId: 'codex-only',
        updatedAt: 1_000,
        orchestration: { taskId: 't-codex', dispatchId: 'd-codex', displayName: 'codex' }
      })
    )
    render(<DutyDeskLiveCrew />)
    expect(
      screen.getAllByTestId('duty-desk-live-account-badge').map((badge) => badge.textContent)
    ).toEqual(['Acct 1', 'Acct 2', 'Acct 3'])
    expect(screen.getByTestId('duty-desk-live-parallel-accounts').textContent).toBe(
      '2 accts parallel'
    )
  })

  it('counts only accounts that are working now', () => {
    showCrew(['working', 'done', 'done'])
    render(<DutyDeskLiveCrew />)
    expect(screen.getAllByTestId('duty-desk-live-account-badge')).toHaveLength(3)
    expect(screen.queryByTestId('duty-desk-live-parallel-accounts')).toBeNull()
  })
})
