import React from 'react'
import { AlertTriangle, ChevronDown, Settings2 } from 'lucide-react'
import type AgentCombobox from '@/components/agent/AgentCombobox'
import { AgentLaunchPicker } from '@/components/agent/AgentLaunchPicker'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { NewWorkspaceComposerCardProps } from './new-workspace-composer-card-props'

type NewWorkspaceComposerAgentSectionProps = Pick<
  NewWorkspaceComposerCardProps,
  | 'quickAgent'
  | 'agentSurfaceRows'
  | 'agentPickerDraft'
  | 'agentSetupDisabled'
  | 'onQuickAgentChange'
  | 'agentRows'
  | 'onOpenAgentSettings'
  | 'createDisabled'
  | 'onCreate'
  | 'advancedOpen'
  | 'onToggleAdvanced'
  | 'bindToActiveBayOption'
  | 'missingFrontDeskAgentLabel'
> & {
  setupFailed?: boolean
  defaultTuiAgent: React.ComponentProps<typeof AgentCombobox>['defaultAgent']
  handleSetDefaultAgent: (
    next: Parameters<NonNullable<React.ComponentProps<typeof AgentCombobox>['onSetDefault']>>[0]
  ) => void
}

export function NewWorkspaceComposerAgentSection({
  quickAgent,
  agentSurfaceRows,
  agentPickerDraft,
  agentSetupDisabled,
  onQuickAgentChange,
  onOpenAgentSettings,
  createDisabled,
  onCreate,
  advancedOpen,
  setupFailed = false,
  onToggleAdvanced,
  defaultTuiAgent,
  handleSetDefaultAgent,
  bindToActiveBayOption,
  missingFrontDeskAgentLabel
}: NewWorkspaceComposerAgentSectionProps): React.JSX.Element {
  const t = useTranslate()
  return (
    <>
      {bindToActiveBayOption ? (
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border/70 bg-muted/25 px-2.5 py-2 text-xs text-foreground">
          <Checkbox
            checked={bindToActiveBayOption.checked}
            onCheckedChange={(checked) => bindToActiveBayOption.onChange(checked === true)}
          />
          <span>
            {t(
              'components.newWorkspace.bindToActiveBay',
              'Bind this project to {{bay}} (enable multi-agent workflow)',
              { bay: bindToActiveBayOption.bayLabel }
            )}
          </span>
        </label>
      ) : null}
      <div className="min-w-0 space-y-1" data-contextual-tour-target="workspace-creation-agent">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-medium text-muted-foreground">
            {t('components.newWorkspace.agentOptional', 'Agent [Optional]')}
          </label>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={(event) => onOpenAgentSettings(event.currentTarget)}
                tabIndex={-1}
                className="size-5 shrink-0 rounded-sm text-muted-foreground hover:text-foreground"
                aria-label={t(
                  'auto.components.NewWorkspaceComposerCard.ab63f25397',
                  'Open agent settings'
                )}
              >
                <Settings2 className="size-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              {t('auto.components.NewWorkspaceComposerCard.ba64270bdb', 'Configure agents')}
            </TooltipContent>
          </Tooltip>
        </div>
        <AgentLaunchPicker
          model={agentSurfaceRows?.model ?? { state: 'loading', placeholderCount: 2 }}
          agent={quickAgent}
          value={agentPickerDraft}
          cli={agentSurfaceRows?.selection.cli === true}
          setupDisabled={agentSetupDisabled}
          onTriggerEnter={createDisabled ? undefined : onCreate}
          emptyLabel={t('auto.components.agent.AgentCombobox.986f946354', 'Blank Terminal')}
          defaultAgent={defaultTuiAgent}
          onSetDefault={handleSetDefaultAgent}
          onSelectBlankTerminal={() => onQuickAgentChange(null)}
          onPick={(agent, draft, entry) => onQuickAgentChange(agent, draft?.surface, draft, entry)}
        />
        {missingFrontDeskAgentLabel ? (
          <p className="flex items-start gap-1.5 pt-1 text-[11px] text-amber-500">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" />
            <span>
              {t(
                'components.newWorkspace.missingFrontDeskAgent',
                'This bay defaults to {{agent}} as Front-Desk, which was not detected on this host.',
                { agent: missingFrontDeskAgentLabel }
              )}
            </span>
          </p>
        ) : null}
      </div>

      <div className="!mb-2 flex items-center gap-2">
        <Button
          type="button"
          variant="disclosure"
          size="sm"
          onClick={onToggleAdvanced}
          aria-expanded={advancedOpen}
          className="-ml-2"
        >
          {t('auto.components.NewWorkspaceComposerCard.f0470c7383', 'Advanced')}
          <ChevronDown
            className={cn(
              'size-4 transition-transform motion-reduce:transition-none',
              advancedOpen && 'rotate-180'
            )}
          />
        </Button>
        {import.meta.env.DEV && !advancedOpen && setupFailed ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-destructive">
            <span className="size-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
            {t('auto.components.NewWorkspaceComposerCard.setupFailedShort', 'Failed')}
          </span>
        ) : null}
      </div>
    </>
  )
}
