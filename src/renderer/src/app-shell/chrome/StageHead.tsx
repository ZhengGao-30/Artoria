import { useCallback, useRef } from 'react'
import type React from 'react'
import { ArrowLeft, ArrowRight, Minimize2 } from 'lucide-react'
import { SidebarToggleIcon } from '@/components/icons/SidebarToggleIcon'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { keepPaneFocusPressProps } from '@/lib/overlay-interaction/focus-keeping-press'
import { TOGGLE_TERMINAL_PANE_EXPAND_EVENT } from '@/constants/terminal'
import {
  canGoBackWorktreeHistory,
  canGoForwardWorktreeHistory
} from '@/store/slices/ui/workspace-navigation-history'
import { useShortcutLabel } from '../../lib/keyboard/useShortcutLabel'
import { useAppStore } from '../../store/index'
import { showWorkspaceListThen } from '../../components/app-rail/app-rail-navigation'
import { shouldShowWorktreeHistoryControls } from './titlebar-worktree-history-controls'
import {
  registerTitlebarSidebarToggle,
  unregisterTitlebarSidebarToggle
} from './titlebar-sidebar-toggle-ref'
import { selectActiveTerminalChromeState } from './active-terminal-chrome-selector'
import { TitlebarBreadcrumb } from './TitlebarBreadcrumb'
import type { AppChromeLayout } from './use-app-chrome-layout'

function HeadButton({
  label,
  tooltip,
  disabled,
  onClick,
  buttonRef,
  children
}: {
  label: string
  tooltip?: string
  disabled?: boolean
  onClick: () => void
  buttonRef?: (node: HTMLButtonElement | null) => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          ref={buttonRef}
          type="button"
          className="sky-head-btn"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
          {...keepPaneFocusPressProps}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {tooltip ?? label}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * The stage head's left end: sidebar toggle, back/forward, and the `project / workspace` crumb (the bay shows in the sky bar). In the
 * workspace view it floats over the tab strip's reserved start (its measured width is that reservation), capped so a
 * long crumb never squeezes the tabs; on other pages it heads the stage as a row.
 */
export function StageHeadLead({
  layout,
  crumb
}: {
  layout: AppChromeLayout
  crumb: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)
  const canGoBack = useAppStore(canGoBackWorktreeHistory)
  const canGoForward = useAppStore(canGoForwardWorktreeHistory)
  const leftSidebarShortcut = useShortcutLabel('sidebar.left.toggle')
  const backShortcut = useShortcutLabel('worktree.history.back')
  const forwardShortcut = useShortcutLabel('worktree.history.forward')
  const registered = useRef<HTMLButtonElement | null>(null)
  const toggleRef = useCallback((node: HTMLButtonElement | null) => {
    if (node) {
      registered.current = node
      registerTitlebarSidebarToggle(node)
    } else if (registered.current) {
      unregisterTitlebarSidebarToggle(registered.current)
      registered.current = null
    }
  }, [])
  const expand = (): void => {
    const { effectiveActiveTabId } = selectActiveTerminalChromeState(useAppStore.getState())
    if (effectiveActiveTabId) {
      window.dispatchEvent(
        new CustomEvent(TOGGLE_TERMINAL_PANE_EXPAND_EVENT, {
          detail: { tabId: effectiveActiveTabId }
        })
      )
    }
  }
  return (
    <div ref={layout.titlebarLeftControlsRef} className="sky-stage-lead" data-sky-stage-lead="">
      {layout.showSidebar ? (
        <HeadButton
          label={t('auto.App.e4b9e7dff7', 'Toggle sidebar')}
          tooltip={t('auto.App.ce37cf5279', 'Toggle sidebar ({{value0}})', {
            value0: leftSidebarShortcut
          })}
          buttonRef={toggleRef}
          onClick={() => {
            if (!showWorkspaceListThen(useAppStore)) {
              toggleSidebar()
            }
          }}
        >
          <SidebarToggleIcon side="left" size={16} />
        </HeadButton>
      ) : null}
      {shouldShowWorktreeHistoryControls(layout.activeView) ? (
        <>
          <HeadButton
            label={t('auto.App.064bd07810', 'Go back')}
            tooltip={t('auto.App.fe21e8f6f5', 'Go back ({{value0}})', { value0: backShortcut })}
            disabled={!canGoBack}
            onClick={() => useAppStore.getState().goBackWorktree()}
          >
            <ArrowLeft size={14} strokeWidth={1.7} />
          </HeadButton>
          <HeadButton
            label={t('auto.App.cf9099fe98', 'Go forward')}
            tooltip={t('auto.App.f7aa73e785', 'Go forward ({{value0}})', {
              value0: forwardShortcut
            })}
            disabled={!canGoForward}
            onClick={() => useAppStore.getState().goForwardWorktree()}
          >
            <ArrowRight size={14} strokeWidth={1.7} />
          </HeadButton>
        </>
      ) : null}
      {crumb ? (
        <span className="sky-stage-crumb">
          <TitlebarBreadcrumb />
        </span>
      ) : null}
      {layout.showTitlebarExpandButton ? (
        <HeadButton
          label={t('auto.App.c1cf0b0e4a', 'Collapse pane')}
          disabled={!layout.activeTabCanExpand}
          onClick={expand}
        >
          <Minimize2 size={14} strokeWidth={1.7} />
        </HeadButton>
      ) : null}
    </div>
  )
}
