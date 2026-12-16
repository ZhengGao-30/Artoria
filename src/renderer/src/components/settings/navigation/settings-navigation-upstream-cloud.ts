import type { SettingsNavSection } from '@/components/settings/navigation/settings-navigation-types'
import { isUpstreamCloudEnabled } from '../../../../../shared/brand/brand-config'

// Panes that only work through Orca's hosted account, sharing and link services.
const UPSTREAM_CLOUD_SECTION_IDS: ReadonlySet<string> = new Set([
  'orca-account',
  'artifacts',
  'share-skills',
  'shared-links'
])

export function isUpstreamCloudSettingsSection(id: string): boolean {
  return UPSTREAM_CLOUD_SECTION_IDS.has(id)
}

/** The no-login fork drops those panes so no dead sign-in buttons remain. */
export function withoutUpstreamCloudSections(sections: SettingsNavSection[]): SettingsNavSection[] {
  return isUpstreamCloudEnabled()
    ? sections
    : sections.filter((section) => !isUpstreamCloudSettingsSection(section.id))
}
