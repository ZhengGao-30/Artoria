import { useCallback } from 'react'
import { usePluginListDerived } from '@/store/plugins/catalog/plugin-contribution-catalog'
import { usePluginAutoUpdatesStore } from '@/store/plugins/updates/plugin-auto-updates'
import { useRequiredPluginFailures } from '@/store/plugins/updates/required-plugin-failures'
import { pluginStatusKind } from '@/components/plugins/presentation/plugin-status-presentation'
import type { PluginHostListEntry } from '../../../../shared/plugins/plugin-list-entry'

const ATTENTION_KINDS = new Set(['blocked', 'review', 'error', 'invalid'])

/**
 * Plugins that need you: the same statuses the Plugins page sorts to the top, updates held for review, and
 * required plugins that failed to install. Tasks and automations have no count until their pages load, so they get none.
 */
export function usePluginsAttentionCount(): number {
  const derive = useCallback(
    (plugins: readonly PluginHostListEntry[]) =>
      plugins
        .filter((plugin) => ATTENTION_KINDS.has(pluginStatusKind(plugin)))
        .map((plugin) => plugin.pluginKey),
    []
  )
  const attention = usePluginListDerived(derive)
  const held = usePluginAutoUpdatesStore((s) => s.needsReview)
  const failed = useRequiredPluginFailures((s) => s.pluginKeys)
  return new Set([...attention, ...Object.keys(held), ...failed]).size
}
