import { app, BrowserWindow } from 'electron'
import { setMainUiLanguage } from '../../i18n/main-i18n'
import {
  registerAppMenu,
  rebuildAppMenu,
  getNextDefaultOnAppearanceSettingValue
} from '../../menu/register-app-menu'
import { zoomDashboardPopoutIfFocused } from '../../window/dashboard-popout-window'
import { zoomWorkspaceSpaceWindowIfFocused } from '../../window/workspace-space-window'
import { recordCrashBreadcrumb } from '../../crash-reporting/breadcrumbs/crash-breadcrumb-store'
import { mainProcessState as state } from '../main-process-state'
import {
  getAppMenuQuitHandlers,
  openSettingsFromSystemMenu,
  runUserInitiatedUpdateCheck,
  sendOpenCrashReport,
  sendOpenFeatureTour,
  sendOpenSetupGuide,
  sendOpenWorktreePalette
} from './main-window-actions'
import { logStartupMilestone } from '../diagnostics/startup-diagnostics'
import { browserManager } from '../../browser/guest-lifecycle/manager/browser-manager'
import type { NativeSettingsProjection } from '../../core-desktop/native-settings-projection'
import { isStatusBarShown } from '../../../shared/status-bar/status-bar-shown'

type StatusBarStateSource = Pick<
  NativeSettingsProjection,
  'getSettings' | 'getUI' | 'onSettingsChanged' | 'onUIChanged'
>

/** The Show Status Bar checkbox mirrors two flags written by different paths; rebuild when either flips it. */
function rebuildMenuWhenStatusBarShownChanges(source: StatusBarStateSource): void {
  let statusBarVisible = source.getUI().statusBarVisible
  let showStatusBar = source.getSettings().showStatusBar
  let shown = isStatusBarShown(statusBarVisible, showStatusBar)
  const refresh = (): void => {
    const next = isStatusBarShown(statusBarVisible, showStatusBar)
    if (next !== shown) {
      shown = next
      rebuildAppMenu()
    }
  }
  source.onUIChanged((ui) => {
    statusBarVisible = ui.statusBarVisible
    refresh()
  })
  source.onSettingsChanged((_updates, settings) => {
    showStatusBar = settings.showStatusBar
    refresh()
  })
}

export async function initializeMainProcessI18nAndMenu(): Promise<void> {
  const store = state.store
  const settingsSource = store ?? state.nativeSettings
  if (!settingsSource) {
    throw new Error('Store must be initialized before menu')
  }
  await setMainUiLanguage(settingsSource.getSettings().uiLanguage)
  logStartupMilestone('i18n-ready')
  registerAppMenu({
    appMenuLabel: state.devInstanceIdentity?.name ?? app.name,
    ...getAppMenuQuitHandlers(),
    onCheckForUpdates: (options) => {
      runUserInitiatedUpdateCheck(options)
    },
    onBeforeReload: ({ ignoreCache, webContentsId }) => {
      if (state.mainWindow?.webContents.id === webContentsId) {
        state.expectedRendererReload.mark(webContentsId)
      }
      recordCrashBreadcrumb('manual_reload_requested', { ignoreCache })
    },
    onOpenSettings: openSettingsFromSystemMenu,
    onOpenWorktreePalette: (targetWindow) =>
      sendOpenWorktreePalette(targetWindow instanceof BrowserWindow ? targetWindow : null),
    toggleFocusedPageDevTools: (focused, window) =>
      browserManager.toggleDevToolsOfFocusedPage(focused, window),
    onOpenSetupGuide: (targetWindow) => {
      recordCrashBreadcrumb('setup_guide_opened')
      sendOpenSetupGuide(targetWindow instanceof BrowserWindow ? targetWindow : null)
    },
    onOpenCrashReport: (targetWindow) => {
      recordCrashBreadcrumb('crash_report_opened')
      sendOpenCrashReport(targetWindow instanceof BrowserWindow ? targetWindow : null)
    },
    onOpenFeatureTour: (targetWindow) => {
      recordCrashBreadcrumb('feature_tour_opened')
      // Route to the invoking renderer so hidden tests/multiple windows do not depend on global focus.
      sendOpenFeatureTour(targetWindow instanceof BrowserWindow ? targetWindow : null)
    },
    // Zoom the focused popout rather than changing the main window behind it.
    onZoomIn: () => {
      if (!zoomDashboardPopoutIfFocused('in') && !zoomWorkspaceSpaceWindowIfFocused('in')) {
        state.mainWindow?.webContents.send('terminal:zoom', 'in')
      }
    },
    onZoomOut: () => {
      if (!zoomDashboardPopoutIfFocused('out') && !zoomWorkspaceSpaceWindowIfFocused('out')) {
        state.mainWindow?.webContents.send('terminal:zoom', 'out')
      }
    },
    onZoomReset: () => {
      if (!zoomDashboardPopoutIfFocused('reset') && !zoomWorkspaceSpaceWindowIfFocused('reset')) {
        state.mainWindow?.webContents.send('terminal:zoom', 'reset')
      }
    },
    onToggleLeftSidebar: () => state.mainWindow?.webContents.send('ui:toggleLeftSidebar'),
    onToggleRightSidebar: () => state.mainWindow?.webContents.send('ui:toggleRightSidebar'),
    onToggleAppearance: (key) => {
      if (key === 'statusBarVisible') {
        // Renderer owns this persisted UI-state toggle; forward it rather than write settings.
        state.mainWindow?.webContents.send('ui:toggleStatusBar')
        // Undo Electron's own checkbox flip; the state change rebuilds it once the renderer applies it.
        rebuildAppMenu()
        return
      }
      if (!store) {
        return
      }
      const current = store.getSettings()
      // Missing default-on values must toggle from visible to hidden; the Mobile item is default-off.
      const next =
        key === 'showMobileButton'
          ? current.showMobileButton !== true
          : getNextDefaultOnAppearanceSettingValue(current[key])
      store.updateSettings({ [key]: next }, { notifyListeners: true })
      rebuildAppMenu()
    },
    getAppearanceState: () => {
      const settings = settingsSource.getSettings()
      const ui = settingsSource.getUI()
      return {
        showTasksButton: settings.showTasksButton !== false,
        showAutomationsButton: settings.showAutomationsButton !== false,
        showMobileButton: settings.showMobileButton === true,
        showTitlebarAppName: settings.showTitlebarAppName !== false,
        statusBarVisible: isStatusBarShown(ui.statusBarVisible, settings.showStatusBar)
      }
    },
    getKeybindings: () => state.core.keybindings?.getOverrides()
  })
  rebuildMenuWhenStatusBarShownChanges(settingsSource)
}
