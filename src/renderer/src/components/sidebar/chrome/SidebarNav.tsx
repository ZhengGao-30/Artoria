import React from 'react'
import { Blocks, BookOpen, CalendarClock, EyeOff, Files, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '@/store/index'
import { cn } from '@/lib/class-names'
import { useMobileSidebarOnboardingBadge } from './mobile-sidebar-onboarding-badge'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SetupGuideSidebarEntry } from '../../setup-guide/SetupGuideSidebarEntry'
import {
  HideSidebarMenu,
  SidebarNavIcon,
  SidebarSelectionPill,
  sidebarNavRowClassName
} from './sidebar-nav-controls'
import type { AnimeIconName } from '@/assets/anime/icons/anime-icons'
import { useTranslate } from '@/i18n/use-translate'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { selectAppRailVisible } from '../../app-rail/app-rail-layout'
import { isUpstreamCloudEnabled } from '../../../../../shared/brand/brand-config'
import { SidebarNewConversationButton } from './SidebarNewConversationButton'

export function shouldShowMobileButton(
  settings: Partial<Pick<GlobalSettings, 'showMobileButton'>> | null | undefined
): boolean {
  // Default-off: existing profiles without a choice were migrated to an explicit true on load.
  return settings?.showMobileButton === true
}

export function shouldShowAutomationsButton(
  settings: Partial<Pick<GlobalSettings, 'showAutomationsButton'>> | null | undefined
): boolean {
  return settings?.showAutomationsButton !== false
}

export function shouldShowArtifactsButton(
  settings: Partial<Pick<GlobalSettings, 'showArtifactsButton'>> | null | undefined
): boolean {
  // Artifacts need Orca's hosted share service.
  return isUpstreamCloudEnabled() && settings?.showArtifactsButton === true
}

export function shouldShowSkillsButton(
  settings: Partial<Pick<GlobalSettings, 'showSkillsButton'>> | null | undefined
): boolean {
  return settings?.showSkillsButton === true
}

/** The list's Plugins row stands in for the rail page and the status bar entry; plugins are desktop-only. */
export function shouldShowPluginsSidebarRow(
  settings: Partial<Pick<GlobalSettings, 'showPluginsButton'>> | null | undefined
): boolean {
  return settings?.showPluginsButton === true && !isWebClientLocation()
}

export function shouldShowAgentDashboardButton(
  settings: Partial<Pick<GlobalSettings, 'experimentalAgentDashboardPopout'>> | null | undefined
): boolean {
  return settings?.experimentalAgentDashboardPopout === true
}

const AgentDashboardSidebarEntry = lazyWithRetry(
  () => import('../../dashboard/sidebar/AgentDashboardSidebarEntry')
)
const LazySidebarTaskNavButton = lazyWithRetry(
  () =>
    import('./SidebarTaskNavButton').then((module) => ({
      default: module.SidebarTaskNavButton
    })),
  { reloadKey: 'sidebar-task-nav-button' }
)

function SidebarNavRow({
  active,
  icon,
  iconName,
  label,
  onOpen,
  onHide
}: {
  active: boolean
  icon: React.ComponentProps<typeof SidebarNavIcon>['fallback']
  iconName: AnimeIconName
  label: string
  onOpen: () => void
  onHide: () => void
}): React.JSX.Element {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          onClick={onOpen}
          aria-current={active ? 'page' : undefined}
          className={sidebarNavRowClassName(active)}
        >
          {active ? <SidebarSelectionPill /> : null}
          <SidebarNavIcon name={iconName} fallback={icon} active={active} />
          <span className="min-w-0 flex-1 truncate">{label}</span>
        </button>
      </ContextMenuTrigger>
      <HideSidebarMenu onHide={onHide} />
    </ContextMenu>
  )
}

const SidebarNav = React.memo(function SidebarNav() {
  const t = useTranslate()
  // Subscribe across this memo boundary; translate still handles pseudo-localization.
  useTranslation()
  const openAutomationsPage = useAppStore((s) => s.openAutomationsPage)
  const openMobilePage = useAppStore((s) => s.openMobilePage)
  const openArtifactsPage = useAppStore((s) => s.openArtifactsPage)
  const openSkillsPage = useAppStore((s) => s.openSkillsPage)
  const openPluginsPage = useAppStore((s) => s.openPluginsPage)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const activeView = useAppStore((s) => s.activeView)
  const showAgentDashboardButton = useAppStore((s) => shouldShowAgentDashboardButton(s.settings))
  const showAutomationsButton = useAppStore((s) => shouldShowAutomationsButton(s.settings))
  const showMobileButton = useAppStore((s) => shouldShowMobileButton(s.settings))
  const showArtifactsButton = useAppStore((s) => shouldShowArtifactsButton(s.settings))
  const showSkillsButton = useAppStore((s) => shouldShowSkillsButton(s.settings))
  const showPluginsButton = useAppStore((s) => shouldShowPluginsSidebarRow(s.settings))
  // With the opt-in rail on, Tasks, Automations, Artifacts, Skills, Plugins and Mobile live on the rail instead.
  const appRailVisible = useAppStore(selectAppRailVisible)
  const mobileActive = activeView === 'mobile'
  // The badge's paired-device lookup runs only while the list shows the Mobile row.
  const mobileOnboardingBadge = useMobileSidebarOnboardingBadge(showMobileButton && !appRailVisible)
  const hide = React.useCallback(
    (key: keyof GlobalSettings) => () => void updateSettings({ [key]: false }),
    [updateSettings]
  )
  const hideMobileButton = hide('showMobileButton')

  return (
    <div
      className="flex flex-col gap-0.5 px-2.5 pt-2 pb-2"
      data-contextual-tour-target="sidebar-navigation"
    >
      <SidebarNewConversationButton />
      <SetupGuideSidebarEntry />
      {appRailVisible ? null : (
        <React.Suspense fallback={null}>
          <LazySidebarTaskNavButton />
        </React.Suspense>
      )}
      {showAutomationsButton && !appRailVisible ? (
        <SidebarNavRow
          active={activeView === 'automations'}
          icon={CalendarClock}
          iconName="automations"
          label={t('auto.components.sidebar.SidebarNav.f323383e9a', 'Automations')}
          onOpen={openAutomationsPage}
          onHide={hide('showAutomationsButton')}
        />
      ) : null}
      {showPluginsButton && !appRailVisible ? (
        <SidebarNavRow
          active={activeView === 'plugins'}
          icon={Blocks}
          iconName="plugins"
          label={t('auto.components.settings.PluginsSettingsSection.title', 'Plugins')}
          onOpen={openPluginsPage}
          onHide={hide('showPluginsButton')}
        />
      ) : null}
      {showArtifactsButton && !appRailVisible ? (
        <SidebarNavRow
          active={activeView === 'artifacts'}
          icon={Files}
          iconName="artifacts"
          label={t('auto.components.sidebar.SidebarNav.artifacts', 'Artifacts')}
          onOpen={openArtifactsPage}
          onHide={hide('showArtifactsButton')}
        />
      ) : null}
      {showSkillsButton && !appRailVisible ? (
        <SidebarNavRow
          active={activeView === 'skills'}
          icon={BookOpen}
          iconName="skills"
          label={t('auto.components.sidebar.SidebarNav.skills', 'Skills')}
          onOpen={openSkillsPage}
          onHide={hide('showSkillsButton')}
        />
      ) : null}
      {showAgentDashboardButton ? (
        <React.Suspense fallback={null}>
          <AgentDashboardSidebarEntry />
        </React.Suspense>
      ) : null}
      {showMobileButton && !appRailVisible ? (
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div className={cn('group', sidebarNavRowClassName(mobileActive), 'p-0')}>
              {mobileActive ? <SidebarSelectionPill /> : null}
              <button
                type="button"
                onClick={() => {
                  mobileOnboardingBadge.dismiss()
                  openMobilePage()
                }}
                aria-current={mobileActive ? 'page' : undefined}
                className="flex h-8 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 text-left"
              >
                <SidebarNavIcon name="mobile" fallback={Smartphone} active={mobileActive} />
                <span className="min-w-0 flex-1 truncate">
                  {t('auto.components.sidebar.SidebarNav.1b5c41caee', 'Orca Mobile')}
                </span>
                {mobileOnboardingBadge.visible ? (
                  <span className="shrink-0 rounded-full bg-primary px-1.5 py-px text-[10px] font-semibold text-primary-foreground">
                    {t('auto.components.sidebar.SidebarNav.c86d83b5c3', 'New')}
                  </span>
                ) : null}
              </button>
              {mobileOnboardingBadge.hasPairedDevice ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="mr-1"
                      onClick={(event) => {
                        event.stopPropagation()
                        hideMobileButton()
                      }}
                      aria-label={t(
                        'auto.components.sidebar.SidebarNav.d599269755',
                        'Hide from sidebar'
                      )}
                    >
                      <EyeOff className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top" sideOffset={4}>
                    {t('auto.components.sidebar.SidebarNav.d599269755', 'Hide from sidebar')}
                  </TooltipContent>
                </Tooltip>
              ) : null}
            </div>
          </ContextMenuTrigger>
          <HideSidebarMenu onHide={hideMobileButton} />
        </ContextMenu>
      ) : null}
    </div>
  )
})

export default SidebarNav
