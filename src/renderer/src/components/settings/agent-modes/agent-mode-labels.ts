import type { Translate } from '@/i18n/use-translate'
import { describeEndpointLaunchPreferences } from '../../../../../shared/agent-modes/agent-mode-routing-compiler'
import type {
  AgentModeEffortLevel,
  AgentModeEndpoint,
  AgentModeKind,
  AgentModePermissionScope
} from '../../../../../shared/agent-modes/agent-mode-types'

export function agentModeEffortLabel(effort: AgentModeEffortLevel, t: Translate): string {
  switch (effort) {
    case 'default':
      return t('settings.agentModes.effort.default', 'Default')
    case 'none':
      return t('settings.agentModes.effort.none', 'Off / Minimal')
    case 'low':
      return t('settings.agentModes.effort.low', 'Low')
    case 'medium':
      return t('settings.agentModes.effort.medium', 'Medium')
    case 'high':
      return t('settings.agentModes.effort.high', 'High')
    case 'xhigh':
      return t('settings.agentModes.effort.xhigh', 'Extra high')
  }
}

export function agentModePermissionLabel(scope: AgentModePermissionScope, t: Translate): string {
  switch (scope) {
    case 'read-only':
      return t('settings.agentModes.permission.readOnly', 'Read-only (.research/ notes)')
    case 'plot-and-preview':
      return t('settings.agentModes.permission.plotAndPreview', 'Plot and preview scripts only')
    case 'workspace-write':
      return t('settings.agentModes.permission.workspaceWrite', 'Workspace code and tests')
    case 'full':
      return t('settings.agentModes.permission.full', 'Full autonomous workspace')
  }
}

export function agentModeKindLabel(kind: AgentModeKind, t: Translate): string {
  switch (kind) {
    case 'research':
      return t('settings.agentModes.kind.research', 'Research')
    case 'engineering':
      return t('settings.agentModes.kind.engineering', 'Engineering')
    case 'custom':
      return t('settings.agentModes.kind.custom', 'Custom')
  }
}

/** One or two words, for the effort meter and the segmented control. */
export function agentModeEffortShortLabel(effort: AgentModeEffortLevel, t: Translate): string {
  switch (effort) {
    case 'default':
      return t('artoria.wp4.effort.default', 'Default')
    case 'none':
      return t('artoria.wp4.effort.none', 'Off')
    case 'low':
      return t('artoria.wp4.effort.low', 'Low')
    case 'medium':
      return t('artoria.wp4.effort.medium', 'Mid')
    case 'high':
      return t('artoria.wp4.effort.high', 'High')
    case 'xhigh':
      return t('artoria.wp4.effort.xhigh', 'Max')
  }
}

/** The permission chip: what the knight may touch, in a few words. */
export function agentModePermissionShortLabel(
  scope: AgentModePermissionScope,
  t: Translate
): string {
  switch (scope) {
    case 'read-only':
      return t('artoria.wp4.permission.readOnly', 'Read-only')
    case 'plot-and-preview':
      return t('artoria.wp4.permission.plotAndPreview', 'Plots only')
    case 'workspace-write':
      return t('artoria.wp4.permission.workspaceWrite', 'Writes workspace')
    case 'full':
      return t('artoria.wp4.permission.full', 'Full access')
  }
}

/** Concise hint explaining which model/effort overrides go via CLI flags vs protocol text. */
export function agentModeLaunchHint(endpoint: AgentModeEndpoint, t: Translate): string | null {
  const { accepted, mode } = describeEndpointLaunchPreferences(endpoint)
  switch (mode) {
    case 'default':
      return null
    case 'cli-full': {
      const flags = [
        accepted.model ? `--model ${accepted.model}` : null,
        accepted.effort ? `--effort ${accepted.effort}` : null
      ]
        .filter(Boolean)
        .join(' ')
      return t('settings.agentModes.launchHint.cliFull', 'CLI flags: {{flags}}', { flags })
    }
    case 'cli-model-only':
      return t(
        'settings.agentModes.launchHint.cliModelOnly',
        'CLI sends --model {{model}}; thinking effort is passed in protocol.',
        { model: accepted.model ?? '' }
      )
    case 'effort-spec-only':
      return t(
        'settings.agentModes.launchHint.effortSpecOnly',
        'Model ID blank: thinking effort stays in protocol only; set Model ID to pass --effort.'
      )
    case 'chat-only':
      return t(
        'settings.agentModes.launchHint.chatOnly',
        '{{agent}} applies model/effort overrides only in Chat mode; terminal sessions use its own config.',
        { agent: endpoint.agent }
      )
    case 'model-spec-only':
      return t(
        'settings.agentModes.launchHint.modelSpecOnly',
        '{{agent}} uses its own CLI config; model/effort stay in protocol.',
        { agent: endpoint.agent }
      )
  }
}
