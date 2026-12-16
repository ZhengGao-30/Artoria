import { useMemo } from 'react'
import type React from 'react'
import { ChevronDown, Pencil, Sparkles } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { openCustomBayWorkshop } from '@/components/agent-modes/custom-bay-workshop-store'
import { customAgentModes } from '@/components/sidebar/bay/bay-filter'
import type {
  AgentModeProfile,
  AgentModesSettings
} from '../../../../shared/agent-modes/agent-mode-types'

function CustomTeamRow({
  mode,
  preferCjk
}: {
  mode: AgentModeProfile
  preferCjk: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const name = splitBilingualLabel(mode.name, preferCjk).primary
  return (
    <div className="sky-custom-row">
      <DropdownMenuRadioItem
        value={mode.id}
        indicator="check"
        className="min-w-0 flex-1"
        data-sky-custom-item=""
        title={mode.name}
      >
        <span className="sky-custom-gem" aria-hidden>
          <Sparkles size={13} strokeWidth={1.8} />
        </span>
        <span className="sky-custom-info">
          <span className="sky-custom-name">{name}</span>
          <span className="sky-custom-meta">
            {t('artoria.customBay.skyBar.routes', '{{count}} routes', {
              count: mode.routes.length,
              defaultValue_one: '{{count}} route'
            })}
          </span>
        </span>
      </DropdownMenuRadioItem>
      {/* Its own menu item, so editing a team never activates it. */}
      <DropdownMenuItem
        asChild
        variant="account-row-action"
        onSelect={() => openCustomBayWorkshop({ initialTab: 'manual', editingModeId: mode.id })}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t('artoria.customBay.skyBar.edit', 'Edit {{name}}', { name })}
          title={t('artoria.customBay.skyBar.edit', 'Edit {{name}}', { name })}
        >
          <Pencil />
        </Button>
      </DropdownMenuItem>
    </div>
  )
}

/** The third bay tab: the active custom team's name (or 自定义) opening the saved teams and the two ways to build one. */
export function SkyBarCustomBayMenu({
  agentModes,
  onActivate
}: {
  agentModes: AgentModesSettings
  onActivate: (modeId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const customModes = useMemo(() => customAgentModes(agentModes.modes), [agentModes])
  const activeCustom = customModes.find((mode) => mode.id === agentModes.activeModeId) ?? null
  const tabLabel = t('artoria.customBay.skyBar.tab', 'Custom')
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={
            activeCustom ? 'sky-bay-custom-trigger art-sel-line' : 'sky-bay-custom-trigger'
          }
          aria-pressed={activeCustom !== null}
          title={activeCustom?.name ?? tabLabel}
        >
          <Sparkles size={15} strokeWidth={1.7} aria-hidden />
          <span className="sky-bay-label sky-bay-custom-name">
            {activeCustom ? splitBilingualLabel(activeCustom.name, preferCjk).primary : tabLabel}
          </span>
          <ChevronDown className="sky-bay-chevron" size={13} strokeWidth={1.8} aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={8} data-sky-custom-menu="">
        <DropdownMenuLabel data-sky-custom-head="">
          <span>{t('artoria.customBay.skyBar.saved', 'Saved custom teams')}</span>
          <span className="sky-custom-menu-count">
            {t('artoria.customBay.skyBar.count', '{{count}} teams', {
              count: customModes.length,
              defaultValue_one: '{{count}} team'
            })}
          </span>
        </DropdownMenuLabel>
        {customModes.length === 0 ? (
          <p className="sky-custom-empty">
            {t('artoria.customBay.skyBar.empty', 'No custom teams yet. Build one below.')}
          </p>
        ) : (
          <DropdownMenuRadioGroup value={agentModes.activeModeId} onValueChange={onActivate}>
            {customModes.map((mode) => (
              <CustomTeamRow key={mode.id} mode={mode} preferCjk={preferCjk} />
            ))}
          </DropdownMenuRadioGroup>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          data-sky-custom-create="ai"
          onSelect={() => openCustomBayWorkshop({ initialTab: 'ai' })}
        >
          {t('artoria.customBay.skyBar.createAi', '✨ New team with AI')}
        </DropdownMenuItem>
        <DropdownMenuItem
          data-sky-custom-create="manual"
          onSelect={() => openCustomBayWorkshop({ initialTab: 'manual' })}
        >
          {t('artoria.customBay.skyBar.createManual', '🛠️ New team by hand')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
