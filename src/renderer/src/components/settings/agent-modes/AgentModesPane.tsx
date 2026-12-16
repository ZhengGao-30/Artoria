import { useState } from 'react'
import { CopyPlus, RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { openCustomBayWorkshop } from '@/components/agent-modes/custom-bay-workshop-store'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { matchesSettingsSearch } from '../search/settings-search'
import { getAgentModesPaneSearchEntries } from './agent-modes-search'
import { AgentModeRoutingSection } from './AgentModeRoutingSection'
import { AgentModeGuardrailsSection } from './AgentModeGuardrailsSection'
import { AgentModePromptPreviewSection } from './AgentModePromptPreviewSection'
import { DraftInput, DraftTextarea } from './agent-mode-draft-fields'
import { AgentModeBayCard } from './AgentModeBayCard'
import { AgentModeAiBayTile, AgentModeNewBayTile } from './AgentModeNewBayTile'
import { AgentModeLeadDome } from './AgentModeLeadDome'
import {
  createCustomAgentMode,
  getBuiltInAgentMode
} from '../../../../../shared/agent-modes/agent-mode-presets'
import { normalizeAgentModesSettings } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import { MAX_AGENT_MODES } from '../../../../../shared/agent-modes/agent-mode-settings-sanitizer'
import type {
  AgentModeProfile,
  AgentModesSettings
} from '../../../../../shared/agent-modes/agent-mode-types'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'

type AgentModesPaneProps = {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void | Promise<void>
}

export function AgentModesPane({
  settings,
  updateSettings
}: AgentModesPaneProps): React.JSX.Element {
  const t = useTranslate()
  const searchQuery = useAppStore((s) => s.settingsSearchQuery)
  const searchEntries = getAgentModesPaneSearchEntries()
  const visible = matchesSettingsSearch(searchQuery, searchEntries)
  const [editingModeId, setEditingModeId] = useState<string | null>(null)

  const agentModes = normalizeAgentModesSettings(settings.agentModes)
  const activeMode =
    agentModes.modes.find((mode) => mode.id === agentModes.activeModeId) ?? agentModes.modes[0]
  // The bay picked for editing; the app keeps running in the active one until "set as current".
  const editingMode = agentModes.modes.find((mode) => mode.id === editingModeId) ?? activeMode

  const persistModes = (next: AgentModesSettings) => {
    void updateSettings({ agentModes: normalizeAgentModesSettings(next) })
  }

  const updateEditingMode = (updater: (mode: AgentModeProfile) => AgentModeProfile) => {
    persistModes({
      ...agentModes,
      modes: agentModes.modes.map((mode) => (mode.id === editingMode.id ? updater(mode) : mode))
    })
  }

  const handleDuplicate = (base: AgentModeProfile, newName: string) => {
    // Past the cap the sanitizer would drop the copy and fall back to Research as the active bay.
    if (agentModes.modes.length >= MAX_AGENT_MODES) {
      toast.error(
        t(
          'customBayWorkshop.modeLimit',
          'You have reached the team limit. Delete a custom team, then try again.'
        )
      )
      return
    }
    const created = createCustomAgentMode(base, newName)
    persistModes({
      activeModeId: created.id,
      modes: [...agentModes.modes, created]
    })
    setEditingModeId(created.id)
  }

  const handleResetBuiltIn = () => {
    const fresh = getBuiltInAgentMode(editingMode.id)
    if (!fresh) {
      return
    }
    updateEditingMode(() => fresh)
  }

  const handleDeleteCustom = () => {
    if (editingMode.builtIn) {
      return
    }
    const remaining = agentModes.modes.filter((mode) => mode.id !== editingMode.id)
    persistModes({
      activeModeId:
        agentModes.activeModeId === editingMode.id
          ? (remaining[0]?.id ?? 'research')
          : agentModes.activeModeId,
      modes: remaining
    })
    setEditingModeId(null)
  }

  if (!visible) {
    return <div />
  }

  return (
    <SearchableSetting
      title={t('settings.agentModes.heading', 'Agent Modes Workbench')}
      description={t(
        'settings.agentModes.subheading',
        'Switch between Research Mode, Engineering Mode, or your own custom workflows. Talk to one Front-Desk model while specialists run in the background.'
      )}
      keywords={searchEntries[0].keywords}
      forceVisible
      className="flex flex-col gap-5"
    >
      <div data-art-bays="">
        {agentModes.modes.map((mode) => (
          <AgentModeBayCard
            key={mode.id}
            mode={mode}
            active={mode.id === activeMode.id}
            selected={mode.id === editingMode.id}
            onSelect={() => setEditingModeId(mode.id)}
            onActivate={() => persistModes({ ...agentModes, activeModeId: mode.id })}
          />
        ))}
        <AgentModeNewBayTile
          onCreate={() =>
            handleDuplicate(editingMode, t('settings.agentModes.newCustomName', 'Custom Mode'))
          }
        />
        <AgentModeAiBayTile onCreate={() => openCustomBayWorkshop({ initialTab: 'ai' })} />
      </div>

      <div data-art-modes-form="">
        <section>
          <div data-art-section-head="">
            <h3>{t('artoria.wp4.lead.title', 'Agent team lead')}</h3>
          </div>
          <AgentModeLeadDome
            frontDesk={editingMode.frontDesk}
            onChange={(frontDesk) => updateEditingMode((mode) => ({ ...mode, frontDesk }))}
          />
        </section>
        <AgentModeRoutingSection
          key={editingMode.id}
          mode={editingMode}
          onUpdateRoutes={(routes) => updateEditingMode((mode) => ({ ...mode, routes }))}
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  handleDuplicate(
                    editingMode,
                    t('settings.agentModes.duplicateName', '{{name}} (Custom)', {
                      name: editingMode.name
                    })
                  )
                }
              >
                <CopyPlus className="size-3.5" />
                {t('settings.agentModes.duplicate', 'Duplicate')}
              </Button>
              {editingMode.builtIn ? (
                <Button type="button" variant="outline" size="xs" onClick={handleResetBuiltIn}>
                  <RotateCcw className="size-3.5" />
                  {t('settings.agentModes.resetPreset', 'Reset preset')}
                </Button>
              ) : (
                <Button type="button" variant="outline" size="xs" onClick={handleDeleteCustom}>
                  <Trash2 className="size-3.5 text-destructive" />
                  {t('settings.agentModes.deleteMode', 'Delete')}
                </Button>
              )}
            </>
          }
        />
      </div>

      <SettingsGroup
        title={t('artoria.wp4.bay.details', 'Bay details')}
        description={t(
          'settings.agentModes.selector.description',
          'Pick a preset or create your own custom routing mode.'
        )}
      >
        <div data-settings-row="" className="grid gap-3 py-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label variant="settings">{t('settings.agentModes.modeName', 'Mode name')}</Label>
            <DraftInput
              value={editingMode.name}
              onCommit={(name) => updateEditingMode((mode) => ({ ...mode, name }))}
              className="h-8"
            />
          </div>
          <div className="space-y-1">
            <Label variant="settings">
              {t('settings.agentModes.modeDescription', 'Description')}
            </Label>
            <DraftTextarea
              value={editingMode.description}
              onCommit={(description) => updateEditingMode((mode) => ({ ...mode, description }))}
              rows={2}
              className="min-h-12"
            />
          </div>
        </div>
      </SettingsGroup>

      <AgentModeGuardrailsSection
        mode={editingMode}
        onUpdateGuardrails={(guardrails) => updateEditingMode((mode) => ({ ...mode, guardrails }))}
      />

      <AgentModePromptPreviewSection
        mode={editingMode}
        allSettings={agentModes}
        onImportSettings={persistModes}
      />
    </SearchableSetting>
  )
}
