import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { isTuiAgentEnabled } from '../../../../shared/agent-launch/catalog/tui-agent-selection'
import { KNIGHTS, KNIGHT_AGENT, type Knight } from '../sidebar/crew/crew-status'
import { buildDeskPetRows, deskPetStandby, type DeskPetRow } from './desk-pet-team'

// Finished turns age out of the board, so the rows are re-read on this beat too.
const TICK_MS = 30_000

let cache: { inputs: readonly unknown[]; rows: DeskPetRow[]; key: string } | null = null

function inputsOf(state: AppState, tick: number): readonly unknown[] {
  return [
    state.agentStatusByPaneKey,
    state.tabsByWorktree,
    state.worktreesByRepo,
    state.repos,
    state.folderWorkspaces,
    state.projectGroups,
    state.settings?.agentModeProjectBindings,
    tick
  ]
}

/** One string per board change, so unrelated store writes never re-render the pet. */
function selectRowsKey(state: AppState, tick: number): string {
  const inputs = inputsOf(state, tick)
  if (cache && cache.inputs.every((input, index) => input === inputs[index])) {
    return cache.key
  }
  const rows = buildDeskPetRows(state, Date.now())
  const key = JSON.stringify(rows)
  cache = { inputs, rows: cache?.key === key ? cache.rows : rows, key }
  return key
}

/** The overview's rows and standing-by agents, read from the live status the renderer already holds
 *  (local and remote hosts alike). */
export function useDeskPetTeam(): { rows: DeskPetRow[]; standby: Knight[] } {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS)
    return () => clearInterval(timer)
  }, [])
  const key = useAppStore((state) => selectRowsKey(state, tick))
  const disabled = useAppStore((s) => s.settings?.disabledTuiAgents)
  return useMemo(() => {
    // The selector just filled the cache for this key.
    const rows = cache?.key === key ? cache.rows : []
    const off = new Set(
      KNIGHTS.filter((knight) => !isTuiAgentEnabled(KNIGHT_AGENT[knight], disabled))
    )
    return { rows, standby: deskPetStandby(rows, off) }
  }, [key, disabled])
}
