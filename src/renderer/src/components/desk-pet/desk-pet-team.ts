import type { AppState } from '@/store/types'
import { findWorktreeById, getWorktreeLookupIndex } from '@/store/github/refresh/worktree-refresh'
import { getTabIdToWorktreeId } from '@/lib/workspace/tabs/tab-worktree-index'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import { animeAvatarIdForAgentName } from '@/assets/anime/anime-assets'
import type { AgentStatusEntry } from '../../../../shared/agent-status/contracts/agent-status-types'
import {
  agentStatusEvidenceObservedAt,
  isFreshNonDoneAgentStatus
} from '../../../../shared/agent-status/contracts/agent-status-freshness'
import { agentMainAgentVerdict } from '../../../../shared/agent-status/lifecycle/agent-main-agent-verdict'
import {
  parseAgentStatusPaneIdentity,
  resolveAgentStatusWorktreeId
} from '../../../../shared/agent-status/identity/agent-status-worktree-attribution'
import { formatAgentTypeLabel } from '../../../../shared/agent-status/presentation/agent-type-label'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../shared/agent-modes/agent-mode-ids'
import { parseWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import { getRepoIdFromWorktreeId } from '../../../../shared/worktree/id'
import {
  getConnectionExecutionHostId,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { KNIGHTS, knightForAvatar, type Knight } from '../sidebar/crew/crew-status'

export type DeskPetRowState = 'working' | 'waiting' | 'done' | 'interrupted' | 'failed'
/** `other` = a project bound to a custom mode; null = unbound projects and folder workspaces. */
export type DeskPetBay = 'research' | 'engineering' | 'other' | null

/** One live agent session as the overview lists it. */
export type DeskPetRow = {
  paneKey: string
  tabId: string | null
  worktreeId: string | null
  /** The host that runs this session, so opening it never lands on a same-id twin elsewhere. */
  executionHostId: ExecutionHostId
  agentType: string | null
  agentName: string
  knight: Knight | null
  state: DeskPetRowState
  step: string | null
  workspaceName: string | null
  projectName: string | null
  bay: DeskPetBay
}

/** A finished turn stays on the board this long before its agent counts as standing by again. */
const DESK_PET_DONE_VISIBLE_MS = 10 * 60_000
const STEP_MAX = 48

function oneLine(text: string | undefined): string | null {
  const line = text?.trim().split('\n')[0]?.trim()
  if (!line) {
    return null
  }
  return line.length > STEP_MAX ? `${line.slice(0, STEP_MAX - 1)}…` : line
}

/** The agent's own word for what it is on: the dispatched task, else the turn's prompt. */
function deskPetStep(entry: AgentStatusEntry): string | null {
  return oneLine(entry.orchestration?.taskTitle) ?? oneLine(entry.prompt)
}

/** Null when the session is standing by: a stale live row, a session boundary or an old finished turn. */
function deskPetRowState(entry: AgentStatusEntry, now: number): DeskPetRowState | null {
  if (entry.state !== 'done') {
    if (!isFreshNonDoneAgentStatus(entry, now)) {
      return null
    }
    return entry.state === 'working' ? 'working' : 'waiting'
  }
  // The evidence clock, not updatedAt: a reconnect restamps updatedAt and must not revive old turns.
  if (
    entry.sessionBoundary ||
    now - agentStatusEvidenceObservedAt(entry) > DESK_PET_DONE_VISIBLE_MS
  ) {
    return null
  }
  // Only a provider fault fails; stops, lost processes and unproven ends are interruptions.
  const verdict = agentMainAgentVerdict(entry)
  return verdict === 'failure'
    ? 'failed'
    : verdict === null || verdict === 'success'
      ? 'done'
      : 'interrupted'
}

function bayOf(state: AppState, worktreeId: string | null): DeskPetBay {
  if (!worktreeId || parseWorkspaceKey(worktreeId)?.type === 'folder') {
    return null
  }
  const mode = state.settings?.agentModeProjectBindings?.[getRepoIdFromWorktreeId(worktreeId)]
  return mode === RESEARCH_MODE_ID
    ? 'research'
    : mode === ENGINEERING_MODE_ID
      ? 'engineering'
      : mode
        ? 'other'
        : null
}

function namesOf(
  state: AppState,
  worktreeId: string | null,
  executionHostId: ExecutionHostId
): { workspaceName: string | null; projectName: string | null } {
  if (!worktreeId) {
    return { workspaceName: null, projectName: null }
  }
  const scope = parseWorkspaceKey(worktreeId)
  if (scope?.type === 'folder') {
    const folder = (selectFolderWorkspaces(state) ?? []).find(
      (candidate) => candidate.id === scope.folderWorkspaceId
    )
    const group = folder
      ? state.projectGroups?.find((candidate) => candidate.id === folder.projectGroupId)
      : undefined
    return { workspaceName: folder?.name ?? null, projectName: group?.name ?? null }
  }
  const lookup = getWorktreeLookupIndex(state).byId.get(worktreeId)
  const worktree =
    findWorktreeById(state, worktreeId, executionHostId) ?? lookup?.unique ?? lookup?.owners[0]
  const repoId = worktree?.repoId ?? getRepoIdFromWorktreeId(worktreeId)
  const repo = state.repos?.find((candidate) => candidate.id === repoId)
  return { workspaceName: worktree?.displayName ?? null, projectName: repo?.displayName ?? null }
}

const STATE_RANK: Record<DeskPetRowState, number> = {
  failed: 0,
  waiting: 1,
  working: 2,
  interrupted: 3,
  done: 4
}

/** Every live session across both bays, most urgent first; standing-by sessions are left out. */
export function buildDeskPetRows(state: AppState, now: number): DeskPetRow[] {
  const statuses = state.agentStatusByPaneKey
  if (!statuses || statuses.size === 0) {
    return []
  }
  const worktreeIdByTabId = getTabIdToWorktreeId(state.tabsByWorktree)
  const rows: DeskPetRow[] = []
  for (const entry of statuses.values()) {
    const rowState = deskPetRowState(entry, now)
    if (!rowState) {
      continue
    }
    const worktreeId = resolveAgentStatusWorktreeId(entry, worktreeIdByTabId)
    const agentType = entry.agentType ?? null
    const executionHostId = getConnectionExecutionHostId(entry.connectionId)
    rows.push({
      paneKey: entry.paneKey,
      tabId: entry.tabId ?? parseAgentStatusPaneIdentity(entry.paneKey)?.tabId ?? null,
      worktreeId,
      executionHostId,
      agentType,
      agentName: formatAgentTypeLabel(agentType),
      knight: knightForAvatar(animeAvatarIdForAgentName(agentType)),
      state: rowState,
      step: deskPetStep(entry),
      bay: bayOf(state, worktreeId),
      ...namesOf(state, worktreeId, executionHostId)
    })
  }
  return rows.sort(
    (a, b) =>
      STATE_RANK[a.state] - STATE_RANK[b.state] ||
      a.agentName.localeCompare(b.agentName) ||
      a.paneKey.localeCompare(b.paneKey)
  )
}

/** The team's agents with no live session, in crew-strip order. */
export function deskPetStandby(rows: readonly DeskPetRow[], off: ReadonlySet<Knight>): Knight[] {
  const busy = new Set(rows.map((row) => row.knight))
  return KNIGHTS.filter((knight) => !busy.has(knight) && !off.has(knight))
}
