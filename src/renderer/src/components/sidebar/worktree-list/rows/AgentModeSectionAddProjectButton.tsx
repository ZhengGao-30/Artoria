import React, { useCallback } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { beginAgentModeProjectAdmission } from '@/lib/agent-modes/agent-mode-project-admission'
import { AddProjectMenu } from '../../project-admission/menu/AddProjectMenu'
import type { AddRepoDialogEntryRequest } from '../../project-admission/dialog/add-repo-dialog-types'
import {
  handleRepoHeaderActionPointerDown,
  stopRepoHeaderKeyboardToggle
} from './header-event-guards'

/** The ordinary add-project menu; whatever it adds joins this mode's section. */
export function AgentModeSectionAddProjectButton({
  modeId,
  label
}: {
  modeId: string
  label: string
}): React.JSX.Element {
  const t = useTranslate()
  const openModal = useAppStore((s) => s.openModal)
  const tooltip = t('sidebar.agentModes.addProject', 'Add project to {{mode}}', { mode: label })
  const handleOpenEntryRequest = useCallback(
    (entryRequest: AddRepoDialogEntryRequest) => {
      beginAgentModeProjectAdmission(modeId, entryRequest.id)
      openModal('add-repo', { entryRequest })
    },
    [modeId, openModal]
  )
  return (
    <AddProjectMenu
      side="bottom"
      align="end"
      tooltipLabel={tooltip}
      tooltipSide="bottom"
      onOpenEntryRequest={handleOpenEntryRequest}
    >
      <Button
        type="button"
        variant="ghost-muted"
        size="icon-xs"
        data-repo-header-action=""
        className="size-5 shrink-0"
        aria-label={tooltip}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={stopRepoHeaderKeyboardToggle}
        onPointerDown={handleRepoHeaderActionPointerDown}
      >
        <Plus className="size-3" />
      </Button>
    </AddProjectMenu>
  )
}
