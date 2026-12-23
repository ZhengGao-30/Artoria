import { memo, Suspense, useCallback, useRef, useState } from 'react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { usePluginViewCaptureStore } from '@/store/plugins/capture/plugin-view-capture'
import { useBotShareReceiveRequest } from '@/components/bots/sharing/bot-share-receive-open'
import { useHandToBotRequest } from '@/components/bots/hand-to-bot/hand-to-bot-open'
import { DiscordSetupMount } from '@/components/bots/discord/DiscordSetupMount'
import { SlackSetupMount } from '@/components/bots/slack/SlackSetupMount'
import { TelegramSetupMount } from '@/components/bots/telegram/TelegramSetupMount'
import { pendingCreationOpensNativeChat } from '@/lib/workspace/creation/pending-worktree-creation'
import { showsFloatingRightSidebarToggle } from '@/components/right-sidebar/visibility/right-sidebar-visibility'
import Sidebar from '../components/sidebar/index'
import RightSidebar from '../components/right-sidebar/RightSidebar'
import { SharedBotPendingPage } from '../components/bots/SharedBotPendingPage'
import { RecoverableRenderErrorBoundary } from '../components/error-boundaries/RecoverableRenderErrorBoundary'
import { FloatingTerminalToggleButton } from '../components/floating-terminal/trigger/FloatingTerminalToggleButton'
import { TerminalWorkbenchContainer } from '../components/terminal/workbench/TerminalWorkbenchContainer'
import type { VirtualizedScrollAnchor } from '../lib/list-interaction/virtualized-scrolling/useVirtualizedScrollAnchor'
import { useRailPageFocusRecovery } from './chrome/use-rail-page-focus-recovery'
import { RightSidebarToggle } from './chrome/RightSidebarToggle'
import { SkyBar } from './chrome/SkyBar'
import { NarrowStarStrip, useNarrowStarmap } from '../components/sidebar/narrow/NarrowStarStrip'
import { StageHeadLead } from './chrome/StageHead'
import './chrome/sky-shell.css'
import '@/web/mobile-deck/artoria-mobile-deck.css'
import { ArtoriaMobileBottomNav } from '@/web/mobile-deck/ArtoriaMobileBottomNav'
import { ArtoriaMobileDutyPane } from '@/web/mobile-deck/ArtoriaMobileDutyPane'
import { ArtoriaMobileTerminalKeyStrip } from '@/web/mobile-deck/ArtoriaMobileTerminalKeyStrip'
import { ArtoriaMobileTopBar } from '@/web/mobile-deck/ArtoriaMobileTopBar'
import {
  DesktopToMobileDeckButton,
  MobileDeckToDesktopButton
} from '@/web/mobile-deck/ArtoriaMobileViewSwitch'
import { useMobileWebDeckMode } from '@/web/mobile-deck/use-mobile-web-deck-mode'
import { ActivityTitlebarControls } from '../components/activity/ActivityTitlebarControls'
import { useActiveBay } from '../components/sidebar/worktree-list/listing/use-agent-mode-sidebar-catalog'
import { useBayFollowsWorkspace } from '../components/sidebar/bay/use-bay-follows-workspace'
import type { AppChromeLayout } from './chrome/use-app-chrome-layout'
import type { FloatingWorkspacePanelState } from '../components/floating-terminal/workspace/use-floating-workspace-panel'
import { ShellPageTransition } from '@/components/shell-motion/ShellPageTransition'
import { ShellPetals } from '@/vendor/react-bits/ShellPetals'
import { useAnimeAmbient } from '@/components/anime/use-anime-motion'
import { useShellBackdropPlain } from '@/components/shell-motion/use-shell-backdrop-plain'

// Skips the shell render each workspace switch causes; its props only change on toggle.
const MemoFloatingTerminalToggleButton = memo(FloatingTerminalToggleButton)

const Landing = lazy(() => import('../components/onboarding/landing/Landing'))
const WorktreeCreationPanel = lazy(
  () => import('../components/worktree-creation/WorktreeCreationPanel')
)
const PendingNativeChatCreation = lazy(
  () => import('../components/worktree-creation/PendingNativeChatCreation')
)
const TaskPage = lazy(() => import('../components/task-page/TaskPage'))
const AutomationsPage = lazy(() => import('../components/automations/AutomationsPage'))
const ActivityPrototypePage = lazy(() => import('../components/activity/ActivityPrototypePage'))
const Settings = lazy(() => import('../components/settings/Settings'))
const SkillsPage = lazy(() => import('../components/skills/SkillsPage'))
const ArtifactsPage = lazy(() => import('../components/artifacts/ArtifactsPage'))
const WorkspaceSpacePage = lazy(() => import('../components/workspace-space/WorkspaceSpacePage'))
const MobilePage = lazy(() => import('../components/mobile/MobilePage'))
const PluginsPage = lazy(() => import('../components/plugins/PluginsPage'))
const HandToBotFlow = lazy(() =>
  import('../components/bots/hand-to-bot/HandToBotFlow').then((module) => ({
    default: module.HandToBotFlow
  }))
)
const BotTemplatesDialog = lazy(() => import('../components/bots/templates/BotTemplatesDialog'))
const BotShareReceiveFlow = lazy(() =>
  import('../components/bots/sharing/BotShareReceiveFlow').then((module) => ({
    default: module.BotShareReceiveFlow
  }))
)
const GitHubInstallMount = lazy(() =>
  import('../components/bots/github/GitHubInstallMount').then((module) => ({
    default: module.GitHubInstallMount
  }))
)
const Terminal = lazy(() => import('../components/terminal/workbench/Terminal'))

type WorktreeSidebarScrollRefs = {
  scrollOffsetRef: React.MutableRefObject<number>
  scrollAnchorRef: React.MutableRefObject<VirtualizedScrollAnchor>
}

function WorktreeSidebar({
  layout,
  scrollRefs
}: {
  layout: AppChromeLayout
  scrollRefs: WorktreeSidebarScrollRefs
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <RecoverableRenderErrorBoundary
      boundaryId="sidebar.worktrees"
      surface="sidebar"
      resetKey={layout.activeView}
      title={t('auto.App.1468601e7b', 'The workspace list hit an error.')}
      description={
        layout.leftTitlebarChromeLayout.shouldMount
          ? t(
              'auto.App.bdc71dddc9',
              'The active workspace remains open. Retry the list or switch views.'
            )
          : t(
              'auto.App.cba0fafda5',
              'The active page remains open. Retry the list or switch views.'
            )
      }
    >
      <Sidebar
        worktreeScrollOffsetRef={scrollRefs.scrollOffsetRef}
        worktreeScrollAnchorRef={scrollRefs.scrollAnchorRef}
      />
    </RecoverableRenderErrorBoundary>
  )
}

// A chat-bound creation shows the chat itself, usable before its worktree exists.
function PendingCreationSurface(props: {
  creationId: string
  reserveCollapsedSidebarHeaderSpace: boolean
}): React.JSX.Element {
  const opensChat = useAppStore((s) => {
    const entry = s.pendingWorktreeCreations[props.creationId]
    return entry ? pendingCreationOpensNativeChat(entry) : false
  })
  return opensChat ? <PendingNativeChatCreation {...props} /> : <WorktreeCreationPanel {...props} />
}

function BotShareReceiveMount(): React.JSX.Element | null {
  const request = useBotShareReceiveRequest()
  return request ? (
    <Suspense fallback={null}>
      <BotShareReceiveFlow key={request.key} request={request} />
    </Suspense>
  ) : null
}

function BotTemplatesMount(): React.JSX.Element | null {
  const open = useAppStore((s) => s.activeModal === 'bot-templates')
  return open ? (
    <Suspense fallback={null}>
      <BotTemplatesDialog />
    </Suspense>
  ) : null
}

function HandToBotMount(): React.JSX.Element | null {
  const request = useHandToBotRequest()
  return request ? (
    <Suspense fallback={null}>
      <HandToBotFlow key={request.key} request={request} />
    </Suspense>
  ) : null
}

function ActivePage({ layout }: { layout: AppChromeLayout }): React.JSX.Element {
  const { activeView, hasActiveWorktree, activePendingCreationId, creationLayoutActive } = layout
  return (
    <>
      {activeView === 'terminal' ? null : (
        <ShellPageTransition viewKey={activeView}>
          {activeView === 'settings' ? <Settings /> : null}
          {activeView === 'skills' ? <SkillsPage /> : null}
          {activeView === 'artifacts' ? <ArtifactsPage /> : null}
          {activeView === 'tasks' ? <TaskPage /> : null}
          {activeView === 'automations' ? <AutomationsPage /> : null}
          {activeView === 'activity' ? <ActivityPrototypePage /> : null}
          {activeView === 'space' ? <WorkspaceSpacePage /> : null}
          {activeView === 'mobile' ? <MobilePage /> : null}
          {activeView === 'plugins' ? <PluginsPage /> : null}
        </ShellPageTransition>
      )}
      <BotShareReceiveMount />
      <BotTemplatesMount />
      <HandToBotMount />
      <SlackSetupMount />
      <DiscordSetupMount />
      <TelegramSetupMount />
      <Suspense fallback={null}>
        <GitHubInstallMount />
      </Suspense>
      {activeView === 'terminal' && creationLayoutActive && activePendingCreationId ? (
        <PendingCreationSurface
          creationId={activePendingCreationId}
          reserveCollapsedSidebarHeaderSpace={layout.leftTitlebarChromeLayout.isFloating}
        />
      ) : null}
      {activeView === 'terminal' && !hasActiveWorktree && !creationLayoutActive ? (
        <Landing />
      ) : null}
    </>
  )
}

export function AppWorkspaceShell(props: {
  layout: AppChromeLayout
  floatingWorkspace: FloatingWorkspacePanelState
}): React.JSX.Element {
  const t = useTranslate()
  const { layout, floatingWorkspace } = props
  const ambient = useAnimeAmbient()
  const backdropPlain = useShellBackdropPlain()
  // The petals drift over the sky behind the panes, so they need the canvas's own tone behind them.
  const petalsShown = ambient && backdropPlain
  const pageColumnRef = useRef<HTMLDivElement | null>(null)
  useRailPageFocusRecovery(pageColumnRef)
  // Keep scroll memory above sidebar view remounts to preserve list position.
  const scrollOffsetRef = useRef(0)
  const scrollAnchorRef = useRef<VirtualizedScrollAnchor>(null)
  const sidebarScrollRefs = { scrollOffsetRef, scrollAnchorRef }
  const { setOpenWithFocus } = floatingWorkspace
  // The plugin view capture (orca plugin shot) photographs the right sidebar, which the parked launcher floats over.
  const capturingPluginShot = usePluginViewCaptureStore((s) => s.capturing)
  const toggleFloatingWorkspace = useCallback(
    () => setOpenWithFocus((open) => !open),
    [setOpenWithFocus]
  )
  const bay = useActiveBay()
  useBayFollowsWorkspace()
  const mobileDeck = useMobileWebDeckMode()

  // Settings and the landing page float on the canvas; every other view sits in the stage pane.
  const landing =
    layout.activeView === 'terminal' && !layout.hasActiveWorktree && !layout.creationLayoutActive
  const floatingStage = layout.activeView === 'settings' || landing
  // The workspace view's tab strip is the stage head; its lead floats over the strip's reserved start.
  const leadOverStrip = layout.workspaceChromeActive || layout.creationLayoutActive
  const sidebarShown = layout.showSidebar && layout.sidebarOpen
  const narrow = useNarrowStarmap()
  // Below 900px the star map is a node strip; its expand button shows the full sidebar until it closes or widens.
  const [narrowExpanded, setNarrowExpanded] = useState(false)
  if (narrowExpanded && (!narrow || !sidebarShown)) {
    setNarrowExpanded(false)
  }
  const narrowStrip = narrow && sidebarShown && !narrowExpanded

  return (
    // Avoid active-worktree reset keys that remount whole surfaces during wake.
    <RecoverableRenderErrorBoundary
      boundaryId="app.workspace-shell"
      surface="workspace-shell"
      resetKey={layout.activeView}
      title={t('auto.App.df1d56bf87', 'The workspace shell hit an error.')}
      description={t(
        'auto.App.8504ddf267',
        'The app is still running. Retry the shell or use the menu to report the crash details.'
      )}
    >
      {/* The frame is the sky (canvas); the sky bar runs across the top and the deck's panes float below it. */}
      <div
        // Why isolate only with petals: it makes the frame a stacking context, which positioned frame children
        // would otherwise lose against overlays outside it.
        className={`app-shell-frame art-canvas relative flex flex-col flex-1 min-h-0 overflow-hidden${
          petalsShown ? ' isolate' : ''
        }`}
        data-shell-card=""
        data-sky-shell=""
        data-active-bay={bay ?? undefined}
        data-shell-petals={petalsShown ? '' : undefined}
        data-mobile-deck={mobileDeck.isMobileDeckActive ? mobileDeck.activeTab : undefined}
      >
        {/* Lively motion with ambient on only: petals drift behind the panes, below the sky bar's glass. */}
        {petalsShown ? (
          <ShellPetals className="pointer-events-none absolute inset-x-0 top-(--sky-bar-height) bottom-0 -z-10" />
        ) : null}
        {mobileDeck.isMobileDeckActive ? (
          <ArtoriaMobileTopBar
            activeTab={mobileDeck.activeTab}
            onToggleWorkspaces={() =>
              mobileDeck.setActiveTab(mobileDeck.activeTab === 'workspaces' ? 'chat' : 'workspaces')
            }
          />
        ) : (
          <SkyBar />
        )}
        <div data-sky-deck="">
          <aside
            className={sidebarShown ? 'art-glass' : undefined}
            data-sky-starmap=""
            data-collapsed={sidebarShown || mobileDeck.isMobileDeckActive ? undefined : ''}
            data-narrow={narrowStrip && !mobileDeck.isMobileDeckActive ? '' : undefined}
            aria-label={t('artoria.wp2.starmap.label', 'Star map')}
          >
            {narrowStrip && !mobileDeck.isMobileDeckActive ? (
              <NarrowStarStrip onExpand={() => setNarrowExpanded(true)} />
            ) : null}
            {layout.showSidebar || mobileDeck.isMobileDeckActive ? (
              <WorktreeSidebar layout={layout} scrollRefs={sidebarScrollRefs} />
            ) : null}
            {mobileDeck.isMobileDeckActive && mobileDeck.activeTab === 'workspaces' ? (
              <MobileDeckToDesktopButton setOverrideMode={mobileDeck.setOverrideMode} />
            ) : null}
          </aside>
          {mobileDeck.isMobileDeckActive && mobileDeck.activeTab === 'duty' ? (
            <ArtoriaMobileDutyPane />
          ) : null}
          <div
            className={floatingStage ? undefined : 'art-read'}
            data-workspace-shell-content=""
            data-sky-stage={floatingStage ? 'floating' : 'pane'}
            data-shell-card-settings={layout.activeView === 'settings' ? '' : undefined}
          >
            {!floatingStage && !leadOverStrip ? (
              // Pages other than the workspace view get a real stage-head row.
              <div className="sky-stage-head">
                <StageHeadLead layout={layout} crumb={false} />
                {layout.activeView === 'activity' ? <ActivityTitlebarControls /> : null}
                {/* The legacy titlebar tab slot stays mounted (empty off workspaces) for its portal host. */}
                <div id="titlebar-tabs" className="invisible pointer-events-none min-w-0 flex-1" />
              </div>
            ) : null}
            {/* Why: overflow-clip (not hidden) so focus or scrollIntoView can't scroll the frame and expose a strip below the page. */}
            <div
              className="relative flex flex-1 min-w-0 min-h-0 overflow-clip"
              data-sky-stage-clip=""
            >
              {leadOverStrip || landing ? (
                <div className="sky-stage-lead-overlay">
                  <StageHeadLead layout={layout} crumb={leadOverStrip} />
                </div>
              ) : null}
              {showsFloatingRightSidebarToggle(layout) && (
                <div className="sky-stage-trail">
                  <RightSidebarToggle />
                </div>
              )}
              <div
                ref={pageColumnRef}
                data-app-page-column=""
                // Isolate non-workspace pages so sticky headers stay below the sidebar handles and floating panels.
                className={
                  layout.terminalWorkbenchVisible
                    ? 'relative flex flex-1 min-w-0 min-h-0 flex-col'
                    : 'relative isolate flex flex-1 min-w-0 min-h-0 flex-col'
                }
              >
                {layout.shouldMountTerminalWorkbench ? (
                  <TerminalWorkbenchContainer isVisible={layout.terminalWorkbenchVisible}>
                    <Suspense fallback={null}>
                      <RecoverableRenderErrorBoundary
                        boundaryId="terminal.workbench"
                        surface="terminal-workbench"
                        resetKey="terminal"
                        title={t('auto.App.5a9519aef0', 'The workspace workbench hit an error.')}
                        description={t(
                          'auto.App.98d4ea2823',
                          'Terminal, browser, or editor rendering failed in this workspace. Retry to remount it.'
                        )}
                      >
                        <Terminal />
                      </RecoverableRenderErrorBoundary>
                    </Suspense>
                  </TerminalWorkbenchContainer>
                ) : null}
                <Suspense fallback={null}>
                  <RecoverableRenderErrorBoundary
                    boundaryId={`page.${layout.activeView}`}
                    surface="page"
                    resetKey={layout.activeView}
                    title={t('auto.App.b7a714db1e', 'This page hit an error.')}
                    description={t(
                      'auto.App.03a14f6b5b',
                      'Retry the page or navigate to another Artoria surface.'
                    )}
                  >
                    <ActivePage layout={layout} />
                  </RecoverableRenderErrorBoundary>
                </Suspense>
                <SharedBotPendingPage />
              </div>
            </div>
          </div>
          {/* Retain the shell for stable layout while heavy panels disconnect; tasks can unmount it. */}
          {layout.showRightSidebarControls && !mobileDeck.isMobileDeckActive ? (
            <RecoverableRenderErrorBoundary
              boundaryId="right-sidebar"
              surface="right-sidebar"
              resetKey={
                layout.rightSidebarTab === 'explorer'
                  ? `${layout.rightSidebarTab}:${layout.rightSidebarExplorerView}`
                  : layout.rightSidebarTab
              }
              title={t('auto.App.ed6b168d00', 'The right sidebar hit an error.')}
              description={t(
                'auto.App.8d1e160ed1',
                'Retry the sidebar or switch tabs to reload this surface.'
              )}
            >
              <RightSidebar />
            </RecoverableRenderErrorBoundary>
          ) : null}
        </div>
        {mobileDeck.isMobileDeckActive && mobileDeck.activeTab === 'terminal' ? (
          <ArtoriaMobileTerminalKeyStrip />
        ) : null}
        {mobileDeck.isMobileDeckActive ? (
          <ArtoriaMobileBottomNav
            activeTab={mobileDeck.activeTab}
            onSelectTab={mobileDeck.setActiveTab}
          />
        ) : null}
      </div>
      {/* Why: outside the frame so the parked launcher (z-46) stays above the right sidebar and the floating panel
          (z-45, outside the frame), whatever stacking context the frame forms. */}
      {floatingWorkspace.showToggleButton &&
      !capturingPluginShot &&
      !mobileDeck.isMobileDeckActive ? (
        <MemoFloatingTerminalToggleButton
          open={floatingWorkspace.open}
          onToggle={toggleFloatingWorkspace}
        />
      ) : null}
      {mobileDeck.isForceDesktopOnMobile ? (
        <DesktopToMobileDeckButton setOverrideMode={mobileDeck.setOverrideMode} />
      ) : null}
    </RecoverableRenderErrorBoundary>
  )
}
