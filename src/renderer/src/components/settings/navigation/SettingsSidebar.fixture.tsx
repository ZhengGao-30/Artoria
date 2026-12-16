import {
  Bot,
  Cpu,
  Globe,
  KeyRound,
  Keyboard,
  Palette,
  Plug,
  Settings,
  Shield,
  Sparkles,
  Terminal,
  Wrench
} from 'lucide-react'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import type { SettingsSetupGuideProgress } from '../setup-guide/settings-setup-guide-progress'
import { i18n } from '../../../i18n/i18n'
import { SettingsTitleBand } from '../page/SettingsTitleBand'
import '../settings-artoria.css'
import { SettingsSidebar } from './SettingsSidebar'
import type { SettingsSearchResult } from './settings-search-results'

const MOCK_GROUPS = [
  {
    id: 'round-table' as const,
    title: 'Agent team',
    icon: Bot,
    tint: 'var(--art-rose)',
    sections: [
      { id: 'agents', title: 'Agents', icon: Sparkles, group: 'round-table' },
      { id: 'share-skills', title: 'Skills', icon: Wrench, group: 'round-table' },
      { id: 'mcp-servers', title: 'MCP Servers', icon: Plug, group: 'round-table' },
      { id: 'orchestration', title: 'Orchestration', icon: Cpu, group: 'round-table' }
    ]
  },
  {
    id: 'look' as const,
    title: 'Look & Feel',
    icon: Palette,
    tint: 'var(--mc-text)',
    sections: [
      { id: 'appearance', title: 'Appearance', icon: Palette, group: 'look' },
      { id: 'terminal', title: 'Terminal', icon: Terminal, group: 'look' },
      { id: 'shortcuts', title: 'Keyboard Shortcuts', icon: Keyboard, group: 'look' }
    ]
  },
  {
    id: 'workspace' as const,
    title: 'Workspace',
    icon: Settings,
    tint: 'var(--bay-research)',
    sections: [
      { id: 'general', title: 'General', icon: Settings, group: 'workspace' },
      { id: 'browser', title: 'Browser', icon: Globe, group: 'workspace' },
      { id: 'project-settings', title: 'Projects', icon: KeyRound, group: 'repositories' }
    ]
  },
  {
    id: 'system' as const,
    title: 'System',
    icon: Shield,
    tint: 'var(--art-tx-2)',
    sections: [{ id: 'privacy', title: 'Privacy', icon: Shield, group: 'system' }]
  }
]

const MOCK_REPOS = Array.from({ length: 12 }, (_, index) => ({
  id: `repo-${index + 1}`,
  title: `sample-workspace-${String(index + 1).padStart(2, '0')}`
}))

const MOCK_SEARCH_CANDIDATES: SettingsSearchResult[] = [
  ...MOCK_GROUPS.flatMap((group) =>
    group.sections.map((section) => ({
      key: `${section.id}\u0000${section.title}`,
      section: {
        id: section.id,
        title: section.title,
        description: '',
        icon: section.icon,
        group: 'look' as const,
        searchEntries: []
      },
      entry: { title: section.title, keywords: ['setting', 'option', 'font', 'theme'] },
      isPane: true,
      targetId: section.id
    }))
  ),
  ...Array.from({ length: 24 }, (_, index) => ({
    key: `terminal\u0000Terminal option ${index + 1}`,
    section: {
      id: 'terminal',
      title: 'Terminal',
      description: '',
      icon: Terminal,
      group: 'look' as const,
      searchEntries: []
    },
    entry: {
      title: `Terminal font & scrollback option ${index + 1}`,
      keywords: ['font', 'terminal', 'size', 'option']
    },
    isPane: false,
    targetId: `terminal-opt-${index + 1}`
  })),
  {
    key: 'appearance\u0000Unique single match target',
    section: {
      id: 'appearance',
      title: 'Appearance',
      description: '',
      icon: Palette,
      group: 'look' as const,
      searchEntries: []
    },
    entry: { title: 'Unique single match target', keywords: ['unique-one-item'] },
    isPane: false,
    targetId: 'unique-single'
  }
]

function SidebarShell({
  height = 460,
  emptyProjects = false,
  narrow = false,
  activeSectionId = 'agents',
  setupGuideProgress
}: {
  height?: number
  emptyProjects?: boolean
  narrow?: boolean
  activeSectionId?: string
  setupGuideProgress?: SettingsSetupGuideProgress
}): React.JSX.Element {
  return (
    <div
      data-art-settings=""
      className="art-canvas flex overflow-hidden text-foreground"
      style={{ height: `${height}px` }}
    >
      <div className={narrow ? 'flex w-[220px] shrink-0' : 'flex shrink-0'}>
        <SettingsSidebar
          activeSectionId={activeSectionId}
          settings={null}
          generalGroups={MOCK_GROUPS}
          repoSections={emptyProjects ? [] : MOCK_REPOS}
          projectTree={
            emptyProjects ? [] : MOCK_REPOS.map((section) => ({ kind: 'repo', section, depth: 0 }))
          }
          searchCandidates={MOCK_SEARCH_CANDIDATES}
          searchAutoFocus={false}
          setupGuideProgress={setupGuideProgress}
          onBack={() => {}}
          onSelectSection={() => {}}
          onOpenSearchResult={() => {}}
        />
      </div>
      <div className="art-read flex min-w-0 flex-1 flex-col">
        <SettingsTitleBand
          drawer={{ title: 'Agent team', englishTitle: 'Agent team', tint: 'var(--art-rose)' }}
          title="Agents"
          description="Agents the agent team can dispatch."
          scrollElement={null}
          pageKey="agents"
          onClose={() => {}}
        />
        <div className="flex-1 p-5 text-xs text-muted-foreground">Sample settings pane content</div>
      </div>
    </div>
  )
}

const MOCK_ONBOARDING_PROGRESS: SettingsSetupGuideProgress = {
  ready: true,
  doneCount: 2,
  total: 5,
  firstIncompleteStepId: null
}

const DEFAULT_SETTINGS = getDefaultSettings('/tmp/mock-home')

export const rest = defineFixture({
  width: 520,
  render: () => <SidebarShell />
})

export const onboardingRest = defineFixture({
  width: 520,
  render: () => <SidebarShell setupGuideProgress={MOCK_ONBOARDING_PROGRESS} />
})

export const searchManyScrolled = defineFixture({
  width: 520,
  store: { settingsSearchInputQuery: 'font' },
  render: () => <SidebarShell height={380} />,
  interact: async (frame) => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const scroller = frame.querySelector<HTMLDivElement>('aside .overflow-y-auto')
    if (scroller) {
      scroller.scrollTop = 80
      scroller.dispatchEvent(new Event('scroll', { bubbles: false }))
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
  }
})

export const searchSingleItem = defineFixture({
  width: 520,
  store: { settingsSearchInputQuery: 'unique-one-item' },
  render: () => <SidebarShell height={380} />
})

export const searchNoMatch = defineFixture({
  width: 520,
  store: { settingsSearchInputQuery: 'zzzz-no-match' },
  render: () => <SidebarShell height={380} />
})

export const emptyProjects = defineFixture({
  width: 520,
  render: () => <SidebarShell emptyProjects />
})

export const narrowGerman = defineFixture({
  width: 440,
  store: { settings: { ...DEFAULT_SETTINGS, uiLanguage: 'de' } },
  render: () => <SidebarShell narrow />,
  interact: async () => {
    await i18n.changeLanguage('de')
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
})
