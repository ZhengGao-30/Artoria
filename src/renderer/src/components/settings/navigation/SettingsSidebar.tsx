import type { KeyboardEvent, RefObject } from 'react'
import { Fragment, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import type {
  SettingsNavIcon,
  SettingsNavInstallStatus
} from '@/components/settings/navigation/settings-navigation-types'
import type { ProjectHostSetup } from '../../../../../shared/project/project-types'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { cn } from '@/lib/class-names'
import {
  useSettingsSetupGuideProgress,
  type SettingsSetupGuideProgress
} from '../setup-guide/settings-setup-guide-progress'

import { useTranslate } from '@/i18n/use-translate'
import { resolveLeftSidebarStyleVariables } from '@/app-shell/appearance/left-sidebar-appearance'
import { useAppStore } from '@/store/index'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { Bot } from '../../../../../shared/bot-types'
import { BOTS_SETTINGS_SECTION_ID } from '../bots/bot-settings-section-ids'
import {
  rankSettingsSearchResults,
  SETTINGS_SEARCH_RESULT_LIMIT,
  type SettingsSearchResult
} from './settings-search-results'
import {
  scrollActiveSettingsNavItemIntoView,
  type SettingsDrawerId
} from './settings-navigation-foundations'
import { PROJECT_SETTINGS_SECTION_ID } from './settings-navigation-types'
import { SettingsSearchField, SettingsSearchResultsList } from './SettingsSidebarSearch'
import type { SettingsProjectNavSection } from './SettingsProjectNavRow'
import { SettingsSetupGuideNavRow } from './SettingsSetupGuideNavRow'
import {
  SettingsProjectGroupNav,
  useSettingsProjectGroupCollapse,
  useSettingsProjectSuffixes
} from './SettingsProjectGroupNav'
import type { SettingsProjectTreeNode } from './settings-project-tree'
import type { SettingsProjectHostSelection } from './settings-project-list'
import { getSettingsDrawerIdForSection, useSettingsDrawerState } from './settings-drawer-state'
import { getSettingsTrailPosition, SettingsDrawer, SettingsDrawerPageRow } from './SettingsDrawer'

// Below this window width the nav pane is a strip of drawer icons that flies out on focus.
const SETTINGS_NAV_STRIP_QUERY = '(max-width: 979px)'

type NavSection = {
  id: string
  title: string
  group: string
  icon: SettingsNavIcon
  badge?: string
  installStatus?: SettingsNavInstallStatus
  bot?: Pick<Bot, 'id' | 'name' | 'avatar' | 'hostId'>
}

type NavGroup = {
  id: SettingsDrawerId
  title: string
  icon: SettingsNavIcon
  tint: string
  sections: NavSection[]
}

type SettingsSidebarProps = {
  activeSectionId: string
  activeCheckout?: ProjectHostSetup
  revealRequestTick?: number
  settings: GlobalSettings | null
  generalGroups: NavGroup[]
  repoSections: SettingsProjectNavSection[]
  projectTree: readonly SettingsProjectTreeNode[]
  searchCandidates: readonly SettingsSearchResult[]
  searchInputRef?: RefObject<HTMLInputElement | null>
  searchAutoFocus?: boolean
  setupGuideProgress?: SettingsSetupGuideProgress
  onBack: () => void
  onSelectSection: (sectionId: string, checkout?: SettingsProjectHostSelection) => void
  onPreloadSection?: (sectionId: string) => void
  onOpenSearchResult: (result: SettingsSearchResult) => void
}

type VisibleInstallStatus = Extract<
  SettingsNavInstallStatus,
  'update-available' | 'needs-attention'
>

function isVisibleInstallStatus(
  status: SettingsNavInstallStatus | undefined
): status is VisibleInstallStatus {
  return status === 'update-available' || status === 'needs-attention'
}

export function SettingsSidebar({
  activeSectionId,
  activeCheckout,
  revealRequestTick = 0,
  settings,
  generalGroups,
  repoSections,
  projectTree,
  searchCandidates,
  searchInputRef,
  searchAutoFocus = false,
  setupGuideProgress: setupGuideProgressProp,
  onBack,
  onSelectSection,
  onPreloadSection,
  onOpenSearchResult
}: SettingsSidebarProps): React.JSX.Element {
  const t = useTranslate()
  const searchQuery = useAppStore((state) => state.settingsSearchInputQuery)
  const setSearchQuery = useAppStore((state) => state.setSettingsSearchQuery)
  const navScrollRef = useRef<HTMLElement>(null)
  const listboxId = useId()
  // Ranking follows the deferred query so a large catalog never blocks typing.
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const rankedResults = useMemo(
    () => rankSettingsSearchResults(deferredSearchQuery, searchCandidates),
    [searchCandidates, deferredSearchQuery]
  )
  const searchResults = useMemo(
    () => rankedResults.slice(0, SETTINGS_SEARCH_RESULT_LIMIT),
    [rankedResults]
  )
  const hiddenResultCount = rankedResults.length - searchResults.length
  const isSearching = searchQuery.trim() !== ''
  // The first result is highlighted until the user moves or picks, so Enter opens it.
  const [selectedResultKey, setSelectedResultKey] = useState<string | null>(null)
  const selectedResultIndex = Math.max(
    0,
    searchResults.findIndex((result) => result.key === selectedResultKey)
  )
  const selectedResult = isSearching ? searchResults[selectedResultIndex] : undefined
  const repoSectionById = useMemo(
    () => new Map(repoSections.map((section) => [section.id, section] as const)),
    [repoSections]
  )
  const projectSuffixes = useSettingsProjectSuffixes(repoSections)
  const groupTitleById = useMemo(
    () => new Map(generalGroups.map((group) => [group.id, group.title] as const)),
    [generalGroups]
  )
  const { collapsedGroupIds, toggleGroup, revealSection } = useSettingsProjectGroupCollapse(
    projectTree,
    activeSectionId,
    revealRequestTick
  )
  const getOptionId = (index: number): string => `${listboxId}-option-${index}`

  const pickResult = (result: SettingsSearchResult): void => {
    setSelectedResultKey(result.key)
    revealSection(result.section.id)
    onOpenSearchResult(result)
  }
  const changeSearchQuery = (query: string): void => {
    setSearchQuery(query)
    setSelectedResultKey(null)
  }
  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing) {
      return
    }
    if (event.key === 'Escape' && searchQuery !== '') {
      // Keep the page-level Escape from closing Settings while clearing search.
      event.preventDefault()
      changeSearchQuery('')
      return
    }
    if (!selectedResult) {
      return
    }
    const count = searchResults.length
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const nextIndex = (selectedResultIndex + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
      setSelectedResultKey(searchResults[nextIndex].key)
      document.getElementById(getOptionId(nextIndex))?.scrollIntoView({ block: 'nearest' })
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      pickResult(selectedResult)
    }
  }
  const liveSetupGuideProgress = useSettingsSetupGuideProgress(setupGuideProgressProp === undefined)
  const setupGuideProgress = setupGuideProgressProp ?? liveSetupGuideProgress
  const leftSidebarStyle = useMemo(() => resolveLeftSidebarStyleVariables(settings), [settings])
  const setupActive = activeSectionId === 'setup-guide'
  // Hiding the app-sidebar prompt must not remove Settings’ stable checklist entry.
  const showSetupGuideTopRow =
    setupGuideProgress.ready && setupGuideProgress.doneCount < setupGuideProgress.total
  const resolvedActiveCheckout =
    activeCheckout ?? repoSectionById.get(activeSectionId)?.activeCheckout
  const allGroupSections = useMemo(
    () => generalGroups.flatMap((group) => group.sections),
    [generalGroups]
  )
  const activeDrawerId = getSettingsDrawerIdForSection(activeSectionId, allGroupSections)
  const { openDrawerId, toggleDrawer } = useSettingsDrawerState(activeDrawerId, revealRequestTick)
  const narrow = useMediaQuery(SETTINGS_NAV_STRIP_QUERY)
  useEffect(() => {
    if (isSearching) {
      return
    }
    scrollActiveSettingsNavItemIntoView(navScrollRef.current)
    const frameId = requestAnimationFrame(() =>
      scrollActiveSettingsNavItemIntoView(navScrollRef.current)
    )
    return () => cancelAnimationFrame(frameId)
  }, [
    activeSectionId,
    resolvedActiveCheckout,
    revealRequestTick,
    isSearching,
    showSetupGuideTopRow,
    openDrawerId,
    repoSections.length,
    projectTree.length
  ])
  const selectSection = (sectionId: string, checkout?: SettingsProjectHostSelection): void => {
    // The strip's flyout closes once a page is picked.
    if (narrow && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    onSelectSection(sectionId, checkout)
  }
  const subRowClassName = (isActive: boolean): string =>
    cn('art-settings-sub-row', isActive && 'art-selected')
  const installStatusLabel = (status: VisibleInstallStatus): string => {
    switch (status) {
      case 'update-available':
        return t(
          'auto.components.skills.SkillFreshnessStatusPill.updateAvailable',
          'Update available'
        )
      case 'needs-attention':
        return t('auto.components.skills.SkillFreshnessStatusPill.needsAttention', 'Review skill')
    }
  }
  // Arrow keys walk the visible drawer headers and page rows; Tab still reaches each one.
  const handleNavKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return
    }
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')
    ].filter((item) => item.getClientRects().length > 0)
    const active = document.activeElement
    const index = active instanceof HTMLElement ? items.indexOf(active) : -1
    if (index === -1) {
      return
    }
    event.preventDefault()
    items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  const renderDrawerPages = (group: NavGroup): React.ReactNode => {
    const pages = group.sections.filter((section) => section.id !== 'setup-guide')
    const topLevel = pages.filter((section) => !section.bot)
    const botPages = pages.filter((section) => section.bot)
    return topLevel.map((section, index) => {
      const nestedBots = section.id === BOTS_SETTINGS_SECTION_ID ? botPages : []
      const trail = getSettingsTrailPosition(index, topLevel.length)
      return (
        <Fragment key={section.id}>
          <SettingsDrawerPageRow
            section={section}
            active={activeSectionId === section.id}
            trail={trail}
            statusLabel={
              isVisibleInstallStatus(section.installStatus)
                ? installStatusLabel(section.installStatus)
                : undefined
            }
            onSelect={() => selectSection(section.id)}
            onPreload={() => onPreloadSection?.(section.id)}
          />
          {nestedBots.map((bot) => (
            <SettingsDrawerPageRow
              key={bot.id}
              section={bot}
              nested
              active={activeSectionId === bot.id}
              trail={trail === 'last' || trail === 'only' ? 'only' : 'middle'}
              onSelect={() => selectSection(bot.id)}
              onPreload={() => onPreloadSection?.(bot.id)}
            />
          ))}
          {section.id === PROJECT_SETTINGS_SECTION_ID ? (
            <li
              className="art-trail-row"
              data-trail={trail === 'last' || trail === 'only' ? 'only' : 'middle'}
              data-art-settings-projects=""
            >
              {projectTree.length > 0 ? (
                <SettingsProjectGroupNav
                  nodes={projectTree}
                  collapsedGroupIds={collapsedGroupIds}
                  onToggleGroup={toggleGroup}
                  activeSectionId={activeSectionId}
                  activeCheckout={resolvedActiveCheckout}
                  projectSuffixes={projectSuffixes}
                  navItemClassName={subRowClassName}
                  onSelectSection={selectSection}
                />
              ) : (
                <p className="art-settings-empty-note">
                  {t(
                    'auto.components.settings.SettingsSidebar.df38d612b7',
                    'No projects added yet.'
                  )}
                </p>
              )}
            </li>
          ) : null}
        </Fragment>
      )
    })
  }

  return (
    <div data-art-nav-shell="" data-narrow={narrow ? '' : undefined}>
      <aside
        data-art-nav=""
        data-searching={isSearching ? '' : undefined}
        aria-label={t('artoria.wp4.nav.label', 'Settings navigation')}
        className="art-glass"
        style={leftSidebarStyle}
      >
        <button type="button" onClick={onBack} data-art-settings-back="">
          <ArrowLeft aria-hidden className="size-3.5 shrink-0" />
          <span className="art-strip-hide min-w-0 flex-1 truncate">
            {t('artoria.wp4.nav.back', 'Back to workbench')}
          </span>
          <kbd className="art-strip-hide">Esc</kbd>
        </button>

        <SettingsSearchField
          searchInputRef={searchInputRef}
          searchAutoFocus={searchAutoFocus && !narrow}
          query={searchQuery}
          listboxId={listboxId}
          expanded={isSearching && searchResults.length > 0}
          activeOptionId={selectedResult ? getOptionId(selectedResultIndex) : undefined}
          onQueryChange={changeSearchQuery}
          onKeyDown={handleSearchKeyDown}
        />

        {isSearching ? (
          <SettingsSearchResultsList
            results={searchResults}
            selectedIndex={selectedResultIndex}
            query={searchQuery}
            listboxId={listboxId}
            getOptionId={getOptionId}
            repoSectionById={repoSectionById}
            groupTitleById={groupTitleById}
            hiddenResultCount={hiddenResultCount}
            // The deferred ranking can trail typing by a frame; don't announce a false empty state.
            pending={deferredSearchQuery !== searchQuery}
            onSelect={pickResult}
          />
        ) : null}

        {!isSearching && showSetupGuideTopRow ? (
          <SettingsSetupGuideNavRow
            progress={setupGuideProgress}
            setupActive={setupActive}
            onSelect={() => selectSection('setup-guide')}
          />
        ) : null}

        {/* Not rendered while searching so typing never re-renders every project row. */}
        {isSearching ? null : (
          <nav
            ref={navScrollRef}
            aria-label={t('artoria.wp4.nav.drawers', 'Settings sections')}
            onKeyDown={handleNavKeyDown}
            className="art-settings-drawers scrollbar-sleek"
          >
            {generalGroups.map((group) => (
              <SettingsDrawer
                key={group.id}
                group={group}
                open={openDrawerId === group.id}
                current={activeDrawerId === group.id}
                onToggle={() => toggleDrawer(group.id)}
              >
                {renderDrawerPages(group)}
              </SettingsDrawer>
            ))}
          </nav>
        )}
      </aside>
    </div>
  )
}
