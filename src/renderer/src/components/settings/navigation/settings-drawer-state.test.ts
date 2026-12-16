import { describe, expect, it } from 'vitest'
import { buildSettingsNavigationMetadata } from './useSettingsNavigationMetadata'
import { getSettingsDrawerIdForSection } from './settings-drawer-state'
import { getSettingsSectionId } from './settings-navigation-foundations'

describe('settings drawers', () => {
  it('give every page a drawer, so no deep link or search result lands in a closed nav', () => {
    const sections = buildSettingsNavigationMetadata({
      isMac: true,
      isWindows: false,
      isWebClient: false,
      isDev: true,
      isLinearConnected: true,
      mcpServersAvailable: true,
      floatingWorkspaceInSettings: true,
      repos: []
    })
    const orphans = sections
      .filter((section) => section.id !== 'setup-guide')
      .filter((section) => getSettingsDrawerIdForSection(section.id, sections) === null)
      .map((section) => section.id)
    expect(orphans).toEqual([])
    expect(getSettingsDrawerIdForSection('setup-guide', sections)).toBeNull()
  })

  it('open Workspace for project pages and Connections for bot pages before their rows exist', () => {
    const repoSection = getSettingsSectionId('repo', 'repo-1', new Map())
    const botSection = getSettingsSectionId('bots', null, new Map(), 'bot-1')
    expect(getSettingsDrawerIdForSection(repoSection, [])).toBe('workspace')
    expect(getSettingsDrawerIdForSection('project-settings', [])).toBe('workspace')
    expect(getSettingsDrawerIdForSection(botSection, [])).toBe('connect')
  })
})
