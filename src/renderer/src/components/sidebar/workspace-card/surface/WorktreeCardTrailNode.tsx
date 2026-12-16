import type React from 'react'
import { ArtStarGlyph } from '@/app-shell/chrome/ArtStarGlyph'
import { useWorktreeCardTitleStatus } from './worktree-card-title-status'

export type TrailNodeState = 'working' | 'attention' | 'done' | 'asleep' | 'idle'

/** The star-trail node for a card's rolled-up status: a knight working shows the gold star. */
export function trailNodeState(status: {
  liveWork: 'working' | 'monitoring' | null
  ownAttention: 'needs' | 'failed' | null
  unread: boolean
  sleeping: boolean
}): TrailNodeState {
  if (status.ownAttention) {
    return 'attention'
  }
  if (status.liveWork) {
    return 'working'
  }
  if (status.unread) {
    return 'done'
  }
  return status.sleeping ? 'asleep' : 'idle'
}

/** The node on the row's trail line (the line itself is the row's `.art-trail-row::before`). */
export function WorktreeCardTrailNode(): React.JSX.Element | null {
  const status = useWorktreeCardTitleStatus()
  if (!status) {
    return null
  }
  const state = trailNodeState(status)
  return (
    <span className="art-node sky-trail-node" data-state={state} aria-hidden>
      {state === 'working' ? <ArtStarGlyph size={15} /> : null}
    </span>
  )
}
