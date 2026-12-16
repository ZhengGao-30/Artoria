import type React from 'react'
import { FlaskConical, Hammer } from 'lucide-react'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../../shared/agent-modes/agent-mode-ids'

const MODE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  [RESEARCH_MODE_ID]: FlaskConical,
  [ENGINEERING_MODE_ID]: Hammer
}

/** A built-in mode section shows its bay glyph; everything else keeps its icon. Both are 14px and grey. */
export function SectionHeaderIconGlyph({
  agentModeId,
  icon
}: {
  agentModeId: string | null
  icon: React.ComponentType<{ className?: string }>
}): React.JSX.Element {
  const Icon = (agentModeId ? MODE_ICON[agentModeId] : undefined) ?? icon
  return <Icon className="pointer-events-none size-3.5 text-muted-foreground" />
}
