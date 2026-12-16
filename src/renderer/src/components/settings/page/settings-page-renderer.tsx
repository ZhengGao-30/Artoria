import { SettingsTitleBand } from './SettingsTitleBand'
import { getSettingsDrawerIdForSection } from '../navigation/settings-drawer-state'
import { PROJECT_SETTINGS_SECTION_ID } from '../navigation/settings-navigation-types'
import { getSettingsCheckoutHostId } from '../navigation/settings-checkout-list'
import { getSettingsGroupSectionId } from '../navigation/settings-project-tree'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID,
  parseExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { projectGroupHookOwner } from '../../../../../shared/workspace-setup/hooks/workspace-hook-owner'
import { getGeneralSubPageTitle } from '../general/general-sub-pages'
import { getProjectSubPageTitle } from '../repository/project/ProjectSettingsHub'
import {
  ActiveSettingsSectionProvider,
  SettingsTitleBandProvider
} from '../section-layout/SettingsSection'
import { SettingsContentScrollElementProvider } from './settings-content-scroll-element'
import { SettingsSidebar } from '../navigation/SettingsSidebar'
import { cn } from '@/lib/class-names'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import type { SettingsInteractionController } from './use-settings-interaction-controller'
import { getSettingsHostServerName, type SettingsRenderContext } from './settings-render-context'
import { PickedSettingsHostProvider } from '../host-scope/setting-scope-label'
import {
  LazyActiveSettingsSections,
  preloadSettingsSectionGroup
} from './settings-lazy-section-groups'
import { botIdFromSettingsSectionId, isBotsSettingsSection } from '../bots/bot-settings-section-ids'
import {
  SettingsHostScopePicker,
  shouldShowSettingsHostScopePicker
} from '../host-scope/SettingsHostScopePicker'
import {
  SettingsProjectHostPicker,
  SettingsSingleHostBadge
} from '../host-scope/SettingsProjectHostPicker'

export function renderSettingsLoading(
  interactions: SettingsInteractionController,
  t: Translate = translate
): React.JSX.Element {
  return (
    <div
      ref={interactions.setSettingsRootNode}
      data-art-settings=""
      className="flex min-h-0 flex-1 overflow-hidden"
    >
      <div className="art-read flex flex-1 items-center justify-center text-muted-foreground">
        {t('auto.components.settings.Settings.c7ad095d96', 'Loading settings...')}
      </div>
    </div>
  )
}

function renderSettingsHeaderHostPicker(context: SettingsRenderContext): React.ReactNode {
  const { model, view } = context
  if (
    isBotsSettingsSection(model.activeSectionId) ||
    model.activeSectionId === PROJECT_SETTINGS_SECTION_ID
  ) {
    return null
  }
  const showMultiHostContext =
    !model.isWebClient &&
    shouldShowSettingsHostScopePicker(model.settingsHostScope, model.runtimeEnvironments)

  if (view.activeProject && view.activeCheckout) {
    const activeProject = view.activeProject
    if (activeProject.setups.length > 1) {
      return (
        <SettingsProjectHostPicker
          project={activeProject}
          activeCheckout={view.activeCheckout}
          onSelect={(setup) => {
            model.setSettingsProjectHostSelection(
              activeProject.selectionKey,
              setup.hostId,
              setup.id
            )
            if (model.isWebClient) {
              return
            }
            const parsed = parseExecutionHostId(setup.hostId)
            if (parsed?.kind === 'local') {
              model.setSettingsHostChoice({ kind: 'local' })
            } else if (
              parsed?.kind === 'runtime' &&
              model.runtimeEnvironments.some((env) => env.id === parsed.environmentId)
            ) {
              model.setSettingsHostChoice({
                kind: 'environment',
                environmentId: parsed.environmentId
              })
            }
          }}
        />
      )
    }
    return showMultiHostContext ||
      getSettingsCheckoutHostId(view.activeCheckout) !== LOCAL_EXECUTION_HOST_ID ? (
      <SettingsSingleHostBadge setup={view.activeCheckout} />
    ) : null
  }

  if (model.activeSectionId.startsWith('group-')) {
    const activeGroup = model.hookSettingsGroups.find((group) => {
      const owner = projectGroupHookOwner(group)
      return owner !== null && getSettingsGroupSectionId(owner.id) === model.activeSectionId
    })
    if (!activeGroup) {
      return null
    }
    const groupHostId = getRepoExecutionHostId(activeGroup)
    return showMultiHostContext || groupHostId !== LOCAL_EXECUTION_HOST_ID ? (
      <SettingsSingleHostBadge hostId={groupHostId} path={activeGroup.parentPath ?? undefined} />
    ) : null
  }

  return showMultiHostContext ? (
    <SettingsHostScopePicker
      scope={model.settingsHostScope}
      environments={model.runtimeEnvironments}
      onChoose={model.setSettingsHostChoice}
    />
  ) : null
}

function renderSettingsTitleBand(context: SettingsRenderContext, t: Translate): React.JSX.Element {
  const { model, interactions, navigation, actions, view } = context
  const activeSectionId = model.activeSectionId
  const isProjectPage = activeSectionId.startsWith('repo-') || activeSectionId.startsWith('group-')
  const isBotPage = botIdFromSettingsSectionId(activeSectionId) !== null
  const section = navigation.navSections.find((entry) => entry.id === activeSectionId)
  const drawerId = getSettingsDrawerIdForSection(activeSectionId, navigation.navSections)
  const drawer = view.generalNavGroups.find((group) => group.id === drawerId) ?? null
  // A bot's page is under Bots; its view draws its own crumb below.
  const pageTitle =
    (isBotPage
      ? t('settings.bots.title', 'Bots')
      : activeSectionId === 'setup-guide'
        ? t('auto.components.settings.SettingsSidebar.6503182299', 'Onboarding checklist')
        : section?.title) ?? t('settings.breadcrumb.settings', 'Settings')
  const subPageTitle = model.settingsSearchQuery.trim()
    ? undefined
    : activeSectionId === 'general' && model.generalSubPage
      ? getGeneralSubPageTitle(model.generalSubPage, t)
      : activeSectionId === 'mcp-servers' && model.mcpServerSubPage
        ? model.mcpServerSubPage.title
        : activeSectionId.startsWith('repo-') && model.projectSubPage
          ? getProjectSubPageTitle(model.projectSubPage, t)
          : undefined
  const crumbs = [
    ...(isProjectPage
      ? [
          {
            title: t('settings.breadcrumb.projectSettings', 'Project Settings'),
            onSelect: () => void actions.scrollToSection(PROJECT_SETTINGS_SECTION_ID)
          }
        ]
      : []),
    ...(subPageTitle
      ? [
          {
            title: pageTitle,
            onSelect: () =>
              activeSectionId === 'mcp-servers'
                ? model.setMcpServerSubPage(null)
                : activeSectionId.startsWith('repo-')
                  ? model.setProjectSubPage(null)
                  : model.setGeneralSubPage(null)
          }
        ]
      : [])
  ]
  return (
    <SettingsTitleBand
      drawer={drawer}
      title={subPageTitle ?? pageTitle}
      description={subPageTitle || isBotPage ? undefined : section?.description}
      crumbs={crumbs}
      // The 智能体模式 bay cards carry the art on that page.
      hostPicker={renderSettingsHeaderHostPicker(context)}
      scrollElement={interactions.contentScrollElement}
      pageKey={`${activeSectionId}:${subPageTitle ?? ''}`}
      onClose={interactions.closeSettingsPageWithPromptGuard}
    />
  )
}

export function renderSettingsPage(
  context: SettingsRenderContext,
  t: Translate = translate
): React.JSX.Element {
  const { model, interactions, navigation, actions, view } = context
  return (
    <div
      ref={interactions.setSettingsRootNode}
      data-art-settings=""
      className="flex min-h-0 flex-1 overflow-hidden"
    >
      <SettingsSidebar
        settings={model.settings}
        activeSectionId={model.activeSectionId}
        activeCheckout={view.activeCheckout}
        revealRequestTick={model.pendingNavRequestTick}
        generalGroups={view.generalNavGroups}
        repoSections={view.repoNavSections}
        projectTree={view.projectTree}
        searchCandidates={navigation.searchCandidates}
        searchInputRef={interactions.searchInputRef}
        // Deep-linked panes/modals own focus; plain entry focuses search.
        searchAutoFocus={model.settingsNavigationTarget == null}
        onBack={interactions.closeSettingsPageWithPromptGuard}
        onSelectSection={actions.scrollToSection}
        onPreloadSection={preloadSettingsSectionGroup}
        onOpenSearchResult={(result) => void actions.openSettingsSearchResult(result)}
      />

      <div data-art-settings-content="" className="art-read flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          ref={interactions.setContentScrollNode}
          className={cn(
            'min-h-0 flex-1',
            // Why a stable gutter: pages that start or stop scrolling must not shift sideways.
            view.isFocusedShortcutsPane
              ? 'flex flex-col overflow-hidden'
              : 'overflow-y-auto scrollbar-sleek [scrollbar-gutter:stable]'
          )}
        >
          {renderSettingsTitleBand(context, t)}
          <div
            data-art-settings-body=""
            className={cn(
              'mx-auto flex w-full max-w-[1080px] flex-col gap-6 pt-[22px] pr-8 pl-9',
              view.isFocusedShortcutsPane ? 'min-h-0 flex-1 pb-6' : 'pb-24'
            )}
          >
            {navigation.visibleNavSections.length === 0 ? (
              <div className="flex min-h-[24rem] items-center justify-center rounded-2xl border border-dashed border-border/60 bg-card/30 text-sm text-muted-foreground">
                {t(
                  'auto.components.settings.Settings.noSettingsFoundForQuery',
                  'No settings found for "{{value0}}"',
                  { value0: model.settingsSearchQuery.trim() }
                )}
              </div>
            ) : (
              <SettingsContentScrollElementProvider value={interactions.contentScrollElement}>
                <ActiveSettingsSectionProvider value={model.activeSectionId}>
                  <SettingsTitleBandProvider value>
                    <PickedSettingsHostProvider
                      value={model.isWebClient ? null : getSettingsHostServerName(model, t)}
                    >
                      <LazyActiveSettingsSections context={context} t={t} />
                    </PickedSettingsHostProvider>
                  </SettingsTitleBandProvider>
                </ActiveSettingsSectionProvider>
              </SettingsContentScrollElementProvider>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
