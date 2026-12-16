import React from 'react'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { agentModeIdFromGroupId } from '@/lib/agent-modes/agent-mode-sidebar-groups'
import { ProjectGroupHeaderMenu } from './project-group-header-actions'
import { AgentModeSectionAddProjectButton } from './AgentModeSectionAddProjectButton'
import type { SectionHeaderRowContext } from './section-header-row-context'

/** A mode section offers "+" (add a project to the mode); any other group gets its rename/delete menu. */
export function ProjectGroupHeaderLeadAction({
  ctx,
  groupId,
  hostId,
  label,
  projectGroup
}: {
  ctx: SectionHeaderRowContext
  groupId: string
  hostId?: ExecutionHostId
  label: string
  projectGroup: ProjectGroup | null
}): React.JSX.Element {
  const agentModeId = agentModeIdFromGroupId(groupId)
  return agentModeId ? (
    <AgentModeSectionAddProjectButton modeId={agentModeId} label={label} />
  ) : (
    <ProjectGroupHeaderMenu
      groupId={groupId}
      hostId={hostId}
      label={label}
      projectGroup={projectGroup}
      onRefreshProjectGroup={ctx.onRefreshProjectGroup}
      onRename={ctx.onRenameProjectGroup}
      onDelete={ctx.onDeleteProjectGroup}
    />
  )
}
