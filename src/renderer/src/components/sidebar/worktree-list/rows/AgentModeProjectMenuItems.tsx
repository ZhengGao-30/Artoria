import React from 'react'
import { Check, Sparkles } from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { useAppStore } from '@/store'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import {
  agentModeGroupId,
  SIDEBAR_AGENT_MODE_IDS,
  withoutAgentModeBinding
} from '@/lib/agent-modes/agent-mode-sidebar-groups'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { openCustomBayWorkshop } from '@/components/agent-modes/custom-bay-workshop-store'
import { normalizeAgentModesSettings } from '../../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { customAgentModes } from '../../bay/bay-filter'

/** Binds a project to a mode (a built-in bay or a custom team) or back to no mode. */
export function AgentModeProjectMenuItems({ repo }: { repo: Repo }): React.JSX.Element {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const boundModeId = useAppStore((s) => s.settings?.agentModeProjectBindings?.[repo.id] ?? null)
  const moveProjectToGroup = useAppStore((s) => s.moveProjectToGroup)
  const agentModes = useAppStore((s) => s.settings?.agentModes)
  // A move into an `agent-mode:` group only writes agentModeProjectBindings[repo.id], for custom teams too.
  const customModes = React.useMemo(
    () => customAgentModes(normalizeAgentModesSettings(agentModes).modes),
    [agentModes]
  )
  const labels: Record<(typeof SIDEBAR_AGENT_MODE_IDS)[number], string> = {
    research: t('sidebar.agentModes.research', 'Research'),
    engineering: t('sidebar.agentModes.engineering', 'Engineering')
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Sparkles className="size-3.5" />
        {t('sidebar.agentModes.menu', 'Agent mode')}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {SIDEBAR_AGENT_MODE_IDS.map((modeId) => (
          <DropdownMenuItem
            key={modeId}
            disabled={boundModeId === modeId}
            onSelect={() => void moveProjectToGroup(repo, agentModeGroupId(modeId))}
          >
            <Check className={boundModeId === modeId ? 'size-3.5' : 'size-3.5 opacity-0'} />
            {labels[modeId]}
          </DropdownMenuItem>
        ))}
        {customModes.map((mode) => (
          <DropdownMenuItem
            key={mode.id}
            disabled={boundModeId === mode.id}
            title={mode.name}
            onSelect={() => void moveProjectToGroup(repo, agentModeGroupId(mode.id))}
          >
            <Check className={boundModeId === mode.id ? 'size-3.5' : 'size-3.5 opacity-0'} />
            <Sparkles className="size-3.5" />
            <span className="max-w-60 min-w-0 truncate">
              {splitBilingualLabel(mode.name, preferCjk).primary}
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!boundModeId}
          onSelect={() => {
            const { settings, updateSettings } = useAppStore.getState()
            void updateSettings({
              agentModeProjectBindings: withoutAgentModeBinding(
                settings?.agentModeProjectBindings,
                repo.id
              )
            })
          }}
        >
          <Check className={boundModeId ? 'size-3.5 opacity-0' : 'size-3.5'} />
          {t('sidebar.agentModes.none', 'No mode (Projects)')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openCustomBayWorkshop({ initialTab: 'ai' })}>
          <span aria-hidden className="size-3.5 shrink-0" />
          {t('artoria.customBay.projectMenu.create', '✨ New custom team…')}
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
