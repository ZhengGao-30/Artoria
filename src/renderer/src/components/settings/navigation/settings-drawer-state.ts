import { useState } from 'react'
import { isBotsSettingsSection } from '../bots/bot-settings-section-ids'
import type { SettingsNavSection } from './settings-navigation-types'
import {
  getSettingsDrawerIdForGroup,
  PROJECT_SETTINGS_SECTION_ID_PREFIXES,
  type SettingsDrawerId
} from './settings-navigation-foundations'

// Page order inside each drawer; sections absent here keep their build order after these.
const SETTINGS_DRAWER_SECTION_ORDER: readonly string[] = [
  'agents',
  'agent-modes',
  'accounts',
  'orchestration',
  'mcp-servers',
  'share-skills',
  'computer-use',
  'voice',
  'appearance',
  'chat',
  'input',
  'shortcuts',
  'terminal',
  'floating-workspace',
  'notifications',
  'general',
  'git',
  'browser',
  'workspace-cleanup',
  'automations',
  'tasks',
  'quick-commands',
  'session-history',
  'artifacts',
  'shared-links',
  'integrations',
  'linear',
  'plugins',
  'mobile',
  'mobile-emulator',
  'ssh',
  'servers',
  'orca-account',
  'bots',
  'privacy',
  'developer-permissions',
  'stats',
  'advanced',
  'experimental',
  'dev'
]
const SETTINGS_DRAWER_SECTION_RANK = new Map(
  SETTINGS_DRAWER_SECTION_ORDER.map((id, index) => [id, index] as const)
)

export function sortSettingsDrawerSections<T extends { id: string }>(sections: readonly T[]): T[] {
  const rank = (section: T): number =>
    SETTINGS_DRAWER_SECTION_RANK.get(section.id) ?? SETTINGS_DRAWER_SECTION_ORDER.length
  return sections
    .map((section, index) => ({ section, index }))
    .sort((a, b) => rank(a.section) - rank(b.section) || a.index - b.index)
    .map(({ section }) => section)
}

/** The drawer whose page list holds `sectionId`; null for the checklist card and unknown ids. */
export function getSettingsDrawerIdForSection(
  sectionId: string,
  sections: readonly Pick<SettingsNavSection, 'id' | 'group'>[]
): SettingsDrawerId | null {
  const section = sections.find((entry) => entry.id === sectionId)
  if (section) {
    return getSettingsDrawerIdForGroup(section.group)
  }
  // Pages that exist before their nav row does (a project or bot still loading) keep their drawer.
  if (PROJECT_SETTINGS_SECTION_ID_PREFIXES.some((prefix) => sectionId.startsWith(prefix))) {
    return 'workspace'
  }
  if (isBotsSettingsSection(sectionId)) {
    return 'connect'
  }
  return null
}

/** Clicking a drawer header opens it and closes the others; clicking the open one closes it. */
export function toggleSettingsDrawer(
  openDrawerId: SettingsDrawerId | null,
  clicked: SettingsDrawerId
): SettingsDrawerId | null {
  return openDrawerId === clicked ? null : clicked
}

/** One drawer open at a time; a new current page (or a reveal request) opens the drawer that owns it. */
export function useSettingsDrawerState(
  activeDrawerId: SettingsDrawerId | null,
  revealRequestTick: number
): {
  openDrawerId: SettingsDrawerId | null
  toggleDrawer: (drawerId: SettingsDrawerId) => void
} {
  const [openDrawerId, setOpenDrawerId] = useState<SettingsDrawerId | null>(activeDrawerId)
  const [revealed, setRevealed] = useState({ drawerId: activeDrawerId, tick: revealRequestTick })
  if (activeDrawerId !== revealed.drawerId || revealRequestTick !== revealed.tick) {
    setRevealed({ drawerId: activeDrawerId, tick: revealRequestTick })
    if (activeDrawerId !== null) {
      setOpenDrawerId(activeDrawerId)
    }
  }
  return {
    openDrawerId,
    toggleDrawer: (drawerId) =>
      setOpenDrawerId((current) => toggleSettingsDrawer(current, drawerId))
  }
}
