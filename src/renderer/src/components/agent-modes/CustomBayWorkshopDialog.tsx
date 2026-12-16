import { useState } from 'react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useAgentModeModelCatalog } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { normalizeAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import { getRepoIdFromWorktreeId } from '../../../../shared/worktree/id'
import {
  applyAgentModeWithUndo,
  architectAvailableAgents,
  architectModelCatalog,
  defaultArchitectAdvisorAgent
} from './agent-mode-ai-assist-client'
import {
  closeCustomBayWorkshop,
  useCustomBayWorkshopStore,
  type CustomBayWorkshopTab
} from './custom-bay-workshop-store'
import { useWorkshopArchitectChat } from './workshop/use-workshop-architect-chat'
import { useWorkshopDraft } from './workshop/use-workshop-draft'
import { finalizeWorkshopDraft, workshopDraftAgents } from './workshop/workshop-draft'
import { WorkshopAiPane } from './workshop/WorkshopAiPane'
import { WorkshopManualPane } from './workshop/WorkshopManualPane'
import './custom-bay-workshop.css'

const ADVISOR_CATALOG_AGENTS = ['antigravity', 'claude']

/** 自定义团队工坊: AI co-drafting and manual editing over one shared draft; only a confirm persists. */
export function CustomBayWorkshopDialog(): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const initialTab = useCustomBayWorkshopStore((s) => s.initialTab)
  const editingModeId = useCustomBayWorkshopStore((s) => s.editingModeId)
  const disabledTuiAgents = useAppStore((s) => s.settings?.disabledTuiAgents)
  const agentModes = useAppStore((s) => s.settings?.agentModes)
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const activeRepoId = useAppStore((s) => s.activeRepoId)
  const [tab, setTab] = useState<CustomBayWorkshopTab>(initialTab)
  const workshop = useWorkshopDraft(editingModeId)
  const [advisor, setAdvisor] = useState(() => {
    const modes = normalizeAgentModesSettings(agentModes)
    return defaultArchitectAdvisorAgent(modes.modes.find((mode) => mode.id === modes.activeModeId))
  })
  const availableAgents = architectAvailableAgents(disabledTuiAgents)
  const modelsByAgent = useAgentModeModelCatalog(
    [...workshopDraftAgents(workshop.draft), ...ADVISOR_CATALOG_AGENTS],
    activeWorktreeId
  )
  const chat = useWorkshopArchitectChat({
    draft: workshop.draft,
    availableAgents,
    modelsByAgent: architectModelCatalog(modelsByAgent),
    advisor,
    locale,
    staleDraftNote: t(
      'customBayWorkshop.ai.staleDraft',
      'The draft changed while this was drafting, so it was not applied. Send again to apply.'
    ),
    onProposal: workshop.applyAiDraft
  })
  const currentProjectId = activeWorktreeId
    ? getRepoIdFromWorktreeId(activeWorktreeId)
    : activeRepoId

  const commit = (options: {
    activate: boolean
    bindProjectId: string | null
    successMessage: (name: string) => string
  }): void => {
    if (!workshop.draft) {
      return
    }
    const mode = finalizeWorkshopDraft(workshop.draft, locale)
    if (!mode.name) {
      toast.error(t('customBayWorkshop.nameRequired', 'Give the team a name before saving.'))
      return
    }
    const result = applyAgentModeWithUndo({
      mode,
      activate: options.activate,
      bindProjectId: options.bindProjectId,
      successMessage: options.successMessage(mode.name),
      undoLabel: t('customBayWorkshop.undo', 'Undo')
    })
    if (!result.ok) {
      toast.error(
        t(
          'customBayWorkshop.modeLimit',
          'You have reached the team limit. Delete a custom team, then try again.'
        )
      )
      return
    }
    closeCustomBayWorkshop()
  }

  const confirmAiDraft = (bindProjectId: string | null): void =>
    commit({
      activate: true,
      bindProjectId,
      successMessage: (name) =>
        t('customBayWorkshop.ai.applied', 'Created and activated team “{{name}}”', { name })
    })

  const saveManualDraft = (): void => {
    const saved = workshop.savedMode
    const stored = normalizeAgentModesSettings(useAppStore.getState().settings?.agentModes)
    commit({
      activate: !saved || stored.activeModeId === saved.id,
      bindProjectId: null,
      successMessage: (name) =>
        saved
          ? t('customBayWorkshop.manual.savedEdit', 'Saved changes to “{{name}}”', { name })
          : t('customBayWorkshop.manual.savedNew', 'Saved and activated team “{{name}}”', {
              name
            })
    })
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          closeCustomBayWorkshop()
        }
      }}
    >
      <DialogContent
        surface="panel"
        data-custom-bay-workshop=""
        onOpenAutoFocus={(event) => {
          const target =
            event.target instanceof HTMLElement
              ? event.target.querySelector<HTMLElement>('[data-cbw-autofocus]')
              : null
          if (target) {
            event.preventDefault()
            target.focus()
          }
        }}
      >
        <div className="cbw-header">
          <div className="cbw-header-text">
            <DialogTitle>
              {workshop.editing
                ? t('customBayWorkshop.titleEdit', 'Edit custom team')
                : t('customBayWorkshop.title', 'Custom team workshop')}
            </DialogTitle>
            <DialogDescription>
              {t(
                'customBayWorkshop.description',
                'AI and manual editing share one draft. Nothing is saved until you confirm.'
              )}
            </DialogDescription>
          </div>
          <div className="cbw-mode-switch">
            <ToggleGroup
              type="single"
              variant="segmented-card"
              value={tab}
              aria-label={t('customBayWorkshop.modeSwitch', 'Workshop mode')}
              onValueChange={(value) => {
                if (value === 'ai' || value === 'manual') {
                  setTab(value)
                }
              }}
            >
              <ToggleGroupItem value="ai">
                {t('customBayWorkshop.tabAi', '✨ AI co-design')}
              </ToggleGroupItem>
              <ToggleGroupItem value="manual">
                {t('customBayWorkshop.tabManual', '🛠️ Manual setup')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
        {tab === 'ai' ? (
          <WorkshopAiPane
            workshop={workshop}
            chat={chat}
            advisor={advisor}
            onAdvisorChange={setAdvisor}
            currentProjectId={currentProjectId}
            onConfirm={confirmAiDraft}
          />
        ) : (
          <WorkshopManualPane
            workshop={workshop}
            advisor={advisor}
            availableAgents={availableAgents}
            locale={locale}
            onSave={saveManualDraft}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
