import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Copy, Download, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { compileAgentModePrompt } from '../../../../../shared/agent-modes/agent-mode-routing-compiler'
import { parseAgentModesImportJson } from '../../../../../shared/agent-modes/agent-mode-settings-normalizer'
import { isWindowsUserAgent } from '@/app-shell/platform/user-agent-platform'
import type {
  AgentModeProfile,
  AgentModesSettings
} from '../../../../../shared/agent-modes/agent-mode-types'

type AgentModePromptPreviewSectionProps = {
  mode: AgentModeProfile
  allSettings: AgentModesSettings
  onImportSettings: (settings: AgentModesSettings) => void
}

export function AgentModePromptPreviewSection({
  mode,
  allSettings,
  onImportSettings
}: AgentModePromptPreviewSectionProps): React.JSX.Element {
  const t = useTranslate()
  const [protocolOpen, setProtocolOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')

  // The preview shows what an agent on this computer receives; remote hosts compile at launch.
  const hostPlatform = isWindowsUserAgent() ? 'win32' : 'linux'
  const compiledProtocol = useMemo(
    () => compileAgentModePrompt(mode, { hostPlatform }),
    [mode, hostPlatform]
  )

  const copyText = async (text: string, label: string) => {
    try {
      await window.api.ui.writeClipboardText(text)
      toast.success(t('settings.agentModes.copiedLabel', '{{label}} copied', { label }))
    } catch {
      toast.error(t('settings.agentModes.copyFailed', 'Failed to copy to clipboard'))
    }
  }

  const handleImport = () => {
    const parsed = parseAgentModesImportJson(importText)
    if (!parsed.ok) {
      toast.error(
        parsed.error === 'invalid-json'
          ? t('settings.agentModes.importInvalidJson', 'That text is not valid JSON.')
          : t(
              'settings.agentModes.importMissingModes',
              'The JSON must be an object with a "modes" array.'
            )
      )
      return
    }
    onImportSettings(parsed.settings)
    setImportOpen(false)
    setImportText('')
    toast.success(t('settings.agentModes.importSuccess', 'Imported agent modes configuration'))
  }

  return (
    <SettingsGroup
      title={t('settings.agentModes.protocol.title', 'Quick prompts & compiled protocol')}
      description={t(
        'settings.agentModes.protocol.description',
        'Projects in this mode start their Front-Desk agent with this protocol. Copy it or a kickoff prompt, or export and import mode definitions.'
      )}
      action={
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              void copyText(
                JSON.stringify(allSettings, null, 2),
                t('settings.agentModes.modesJsonLabel', 'Modes JSON')
              )
            }
          >
            <Download className="size-3.5" />
            {t('settings.agentModes.export', 'Export JSON')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setImportOpen((prev) => !prev)}
          >
            <Upload className="size-3.5" />
            {t('settings.agentModes.import', 'Import JSON')}
          </Button>
        </div>
      }
    >
      {mode.quickActions.length > 0 ? (
        <div data-settings-row="" className="space-y-2 py-3">
          <div className="text-xs font-medium text-muted-foreground">
            {t(
              'settings.agentModes.quickActions',
              'Click any quick action to copy a Front-Desk kickoff prompt:'
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {mode.quickActions.map((action) => (
              <Button
                key={action.id}
                type="button"
                variant="secondary"
                size="xs"
                onClick={() =>
                  void copyText(
                    compileAgentModePrompt(mode, {
                      quickActionPrompt: action.prompt,
                      hostPlatform
                    }),
                    action.label
                  )
                }
              >
                <Copy className="size-3" />
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {importOpen ? (
        <div data-settings-row="" className="space-y-2 py-3">
          <Textarea
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
            rows={5}
            variant="code"
            placeholder={t(
              'settings.agentModes.importPlaceholder',
              'Paste exported JSON {"activeModeId": "...", "modes": [...]}'
            )}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="xs" onClick={() => setImportOpen(false)}>
              {t('settings.agentModes.cancel', 'Cancel')}
            </Button>
            <Button type="button" size="xs" onClick={handleImport}>
              {t('settings.agentModes.applyImport', 'Apply imported modes')}
            </Button>
          </div>
        </div>
      ) : null}

      <div data-settings-row="" className="space-y-2 py-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="flex items-center gap-1.5 text-xs font-medium text-foreground hover:underline"
            onClick={() => setProtocolOpen((prev) => !prev)}
          >
            {protocolOpen ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
            {t(
              'settings.agentModes.compiledProtocol',
              'Compiled Front-Desk orchestration protocol'
            )}
          </button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              void copyText(
                compiledProtocol,
                t('settings.agentModes.compiledProtocolLabel', 'Compiled protocol')
              )
            }
          >
            <Copy className="size-3" />
            {t('settings.agentModes.copyProtocol', 'Copy protocol')}
          </Button>
        </div>
        {protocolOpen ? (
          <pre className="scrollbar-sleek max-h-72 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-2xs whitespace-pre-wrap text-muted-foreground">
            {compiledProtocol}
          </pre>
        ) : null}
      </div>
    </SettingsGroup>
  )
}
