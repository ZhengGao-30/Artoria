import { useState } from 'react'
import type React from 'react'
import { Bell, Search, Settings, Smartphone } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { isPairedWebClientWindow } from './desktop-window-chrome'
import {
  useArtoriaAuthorizedDevices,
  useArtoriaPublicTunnelStatus
} from '@/components/mobile/use-artoria-remote-status'
import { useTranslate } from '@/i18n/use-translate'
import { useShortcutKeyComboDetails } from '@/lib/keyboard/useShortcutLabel'
import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { ClickSpark } from '@/vendor/react-bits/ClickSpark'
import { selectActivityInboxEnabled } from '@/lib/activity-center-enabled'
import { activateListRailItem, navigateFromRail } from '@/components/app-rail/app-rail-navigation'
import { useHelpMenuController } from '@/components/sidebar/chrome/help-menu-controller'
import { useSetupMilestones } from '@/components/sidebar/chrome/SidebarSettingsHelpMenu'
import { ArtStarGlyph } from './ArtStarGlyph'
import { TitlebarUpdatePill } from './TitlebarUpdatePill'

function SkyIconButton({
  label,
  pressed,
  children,
  onClick,
  onContextMenu
}: {
  label: string
  pressed?: boolean
  children: React.ReactNode
  onClick: () => void
  onContextMenu?: (event: React.MouseEvent) => void
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="sky-icon-btn"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
          onContextMenu={onContextMenu}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function JumpField(): React.JSX.Element {
  const t = useTranslate()
  const combos = useShortcutKeyComboDetails('worktree.palette')
  const label = t('artoria.wp2.tools.jump', 'Search · Jump')
  return (
    <button
      type="button"
      className="sky-jump"
      aria-label={label}
      title={label}
      onClick={() => useAppStore.getState().openModal('worktree-palette')}
    >
      <Search size={15} strokeWidth={1.7} aria-hidden />
      <span className="sky-jump-label">{label}</span>
      {combos[0] ? (
        <span className="sky-jump-keys pointer-events-none flex items-center">
          <ShortcutKeyCombo
            keys={combos[0].keys}
            doubleTap={combos[0].doubleTap}
            className="inline-flex gap-0.5"
            keyCapClassName="min-w-4 border-(--art-line) bg-(--art-raise) px-1 py-px text-[10px] text-(--art-tx-2) shadow-none"
            separatorClassName="text-[10px] text-(--art-tx-3)"
          />
        </span>
      ) : null}
    </button>
  )
}

/** The same new-workspace composer the project headers and Mod+N open; a star burst on click. */
function NewChatButton(): React.JSX.Element {
  const t = useTranslate()
  return (
    <ClickSpark count={12} radius={40}>
      <button
        type="button"
        data-sky-new-chat=""
        className="sky-new-chat art-cta"
        onClick={() =>
          useAppStore.getState().openModal('new-workspace-composer', { telemetrySource: 'sidebar' })
        }
      >
        <ArtStarGlyph size={14} className="text-current [filter:none]" />
        {t('agShell.sidebar.newConversation', 'New Conversation')}
      </button>
    </ClickSpark>
  )
}

/** Activity: the inbox page when the Activity Center is on, else the sidebar's agents view. */
function openActivity(): void {
  const state = useAppStore.getState()
  if (selectActivityInboxEnabled(state)) {
    navigateFromRail(() => activateListRailItem(useAppStore, 'activity'))
    return
  }
  if (!state.sidebarOpen) {
    state.toggleSidebar()
  }
  state.setSidebarBody(state.sidebarBody === 'agents' ? 'workspaces' : 'agents')
}

/** Gear: click toggles Settings; right-click (or the context-menu key) opens Help, as the old footer menu did. */
function GearButton(): React.JSX.Element {
  const t = useTranslate()
  const settingsActive = useAppStore((s) => s.activeView === 'settings')
  const milestones = useSetupMilestones()
  const help = useHelpMenuController(milestones)
  const [menuOpen, setMenuOpen] = useState(false)
  const settingsLabel = t('auto.components.sidebar.SidebarSettingsHelpMenu.a428c25998', 'Settings')
  const toggleSettings = (): void => {
    const state = useAppStore.getState()
    if (state.activeView === 'settings') {
      state.closeSettingsPage()
    } else {
      state.openSettingsPage()
    }
  }
  return (
    <>
      <DropdownMenu
        modal={false}
        open={menuOpen}
        onOpenChange={(open) => {
          help.handleMenuOpenChange(open)
          setMenuOpen(open)
        }}
      >
        {/* A zero-size anchor, so a plain click stays "toggle Settings" and only the context menu opens Help. */}
        <span className="relative inline-flex" data-sky-no-drag="">
          <SkyIconButton
            label={settingsLabel}
            pressed={settingsActive}
            onClick={toggleSettings}
            onContextMenu={(event) => {
              event.preventDefault()
              setMenuOpen(true)
            }}
          >
            <Settings size={17} strokeWidth={1.7} aria-hidden />
          </SkyIconButton>
          <DropdownMenuTrigger asChild>
            <span
              aria-hidden
              tabIndex={-1}
              className="pointer-events-none absolute right-0 bottom-0 size-0"
            />
          </DropdownMenuTrigger>
        </span>
        <DropdownMenuContent side="bottom" align="end" sideOffset={8} className="w-52">
          <DropdownMenuItem onSelect={toggleSettings}>
            <Settings className="size-3.5" />
            {settingsLabel}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {help.items}
        </DropdownMenuContent>
      </DropdownMenu>
      {help.dialog}
    </>
  )
}

/** Desktop-only one-click trigger for Artoria Remote Hub (星穹远程连线中心) with live tunnel/device dot. */
function RemoteHubButton(): React.JSX.Element | null {
  const t = useTranslate()
  const remoteActive = useAppStore((s) => s.activeView === 'mobile')
  const desktop = !isPairedWebClientWindow()
  const { status: tunnelStatus } = useArtoriaPublicTunnelStatus({ enabled: desktop })
  const { devices } = useArtoriaAuthorizedDevices({ enabled: desktop })
  if (!desktop) {
    return null
  }
  const publicTunnelRunning = tunnelStatus.state === 'running'
  const connectedDevicesCount = devices.length
  const showLiveDot = publicTunnelRunning || connectedDevicesCount > 0
  return (
    <SkyIconButton
      label={t('artoria.remote.skyButton', 'Artoria Remote · 星穹远程')}
      pressed={remoteActive}
      onClick={() => {
        const state = useAppStore.getState()
        if (state.activeView === 'mobile') {
          state.closeMobilePage()
        } else {
          state.openMobilePage()
        }
      }}
    >
      <Smartphone size={17} strokeWidth={1.7} aria-hidden />
      {showLiveDot ? (
        <span
          className="sky-dot"
          data-tone={publicTunnelRunning ? 'emerald' : 'gold'}
          data-testid="skybar-remote-live-dot"
          aria-hidden
        />
      ) : null}
    </SkyIconButton>
  )
}

/** 搜索 · 跳转, 新对话, restart-to-update, 星穹远程, bell and gear. This cluster never folds, so each control stays reachable. */
export function SkyBarTools(): React.JSX.Element {
  const t = useTranslate()
  const activityActive = useAppStore(
    (s) => s.activeView === 'activity' || (s.sidebarOpen && s.sidebarBody === 'agents')
  )
  return (
    <div className="sky-tools" data-sky-no-drag="">
      <JumpField />
      <NewChatButton />
      <TitlebarUpdatePill />
      <RemoteHubButton />
      <SkyIconButton
        label={t('appRail.activity', 'Activity')}
        pressed={activityActive}
        onClick={openActivity}
      >
        <Bell size={17} strokeWidth={1.7} aria-hidden />
      </SkyIconButton>
      <GearButton />
    </div>
  )
}
