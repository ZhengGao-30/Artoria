// "+" on a mode section reuses the ordinary add-project flow; projects that flow adds get bound to the mode.
import { useAppStore } from '@/store/index'
import { SIDEBAR_AGENT_MODE_IDS } from './agent-mode-sidebar-groups'

// The add flow may finish shortly after its dialog closes (clone, nested import, host round trips).
const SETTLE_AFTER_DIALOG_MS = 20_000
const MAX_ADMISSION_MS = 10 * 60_000
// Begun right before the add dialog opens; never seeing it means the entry was abandoned.
const DIALOG_OPEN_GRACE_MS = 5_000

// The add flow hands a non-git folder to this confirmation, which replaces the add dialog.
const ADMISSION_MODALS: ReadonlySet<string> = new Set(['add-repo', 'confirm-non-git-folder'])

let stopActive: (() => void) | null = null

let nextLandingAdmissionId = -1

/** Negative admission IDs for Landing bay cards so they never collide with positive AddProjectMenu IDs. */
export function nextAgentModeAdmissionId(): number {
  return nextLandingAdmissionId--
}

function entryRequestIdOf(modalData: unknown): unknown {
  if (!modalData || typeof modalData !== 'object') {
    return undefined
  }
  const request = 'entryRequest' in modalData ? modalData.entryRequest : undefined
  if (request && typeof request === 'object' && 'id' in request && request.id !== undefined) {
    return request.id
  }
  return 'agentModeAdmissionId' in modalData ? modalData.agentModeAdmissionId : undefined
}

function bindProjects(modeId: string, projectIds: readonly string[]): void {
  const state = useAppStore.getState()
  const next = { ...state.settings?.agentModeProjectBindings }
  for (const id of projectIds) {
    next[id] = modeId
  }
  void state.updateSettings({ agentModeProjectBindings: next })
}

/** Watches the store for projects the add-project flow opened with `entryRequestId` creates and
 *  binds each to `modeId`; any other add-project dialog ends the admission. */
export function beginAgentModeProjectAdmission(modeId: string, entryRequestId: number): void {
  if (!SIDEBAR_AGENT_MODE_IDS.some((id) => id === modeId)) {
    return
  }
  stopActive?.()
  const known = new Set(useAppStore.getState().repos.map((repo) => repo.id))
  let sawDialog = useAppStore.getState().activeModal === 'add-repo'
  let settleTimer: ReturnType<typeof setTimeout> | null = null
  const stop = (): void => {
    unsubscribe()
    clearTimeout(deadline)
    if (settleTimer) {
      clearTimeout(settleTimer)
    }
    if (stopActive === stop) {
      stopActive = null
    }
  }
  const unsubscribe = useAppStore.subscribe((state, previous) => {
    const otherAddDialog =
      state.activeModal === 'add-repo' &&
      (previous.activeModal !== 'add-repo' || state.modalData !== previous.modalData) &&
      entryRequestIdOf(state.modalData) !== entryRequestId
    if (otherAddDialog) {
      stop()
      return
    }
    if (state.repos !== previous.repos) {
      const added = state.repos.map((repo) => repo.id).filter((id) => !known.has(id))
      if (added.length > 0) {
        added.forEach((id) => known.add(id))
        bindProjects(modeId, added)
      }
    }
    const dialogOpen = ADMISSION_MODALS.has(state.activeModal)
    sawDialog ||= dialogOpen
    if (dialogOpen && settleTimer) {
      clearTimeout(settleTimer)
      settleTimer = null
    } else if (!dialogOpen && ADMISSION_MODALS.has(previous.activeModal)) {
      settleTimer = setTimeout(stop, SETTLE_AFTER_DIALOG_MS)
    }
  })
  const deadline = setTimeout(stop, MAX_ADMISSION_MS)
  setTimeout(() => {
    if (!sawDialog) {
      stop()
    }
  }, DIALOG_OPEN_GRACE_MS)
  stopActive = stop
}
