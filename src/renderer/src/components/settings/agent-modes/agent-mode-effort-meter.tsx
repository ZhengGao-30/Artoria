import type React from 'react'
import type { AgentModeEffortLevel } from '../../../../../shared/agent-modes/agent-mode-types'
import { useTranslate } from '@/i18n/use-translate'
import { agentModeEffortShortLabel } from './agent-mode-labels'

const FILLED_BARS: Record<AgentModeEffortLevel, number> = {
  default: 0,
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  xhigh: 3
}

/** Three bars in the bay colour plus the effort's short label. */
export function AgentModeEffortMeter({
  effort
}: {
  effort: AgentModeEffortLevel
}): React.JSX.Element {
  const t = useTranslate()
  const filled = FILLED_BARS[effort]
  return (
    <span data-art-effort={effort}>
      <span aria-hidden className="contents">
        {[0, 1, 2].map((bar) => (
          <i key={bar} data-filled={bar < filled ? '' : undefined} />
        ))}
      </span>
      <span>{agentModeEffortShortLabel(effort, t)}</span>
    </span>
  )
}
