import { isAnimeMotionLevel } from '../../../shared/settings/anime-motion-settings'
import { isMainCharacterId } from '../../../shared/settings/main-character-settings'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import {
  NEW_TAB_MENU_LAYOUT_SETTING,
  normalizeNewTabMenuLayout
} from '../../../shared/new-tab-menu/new-tab-menu-layout'

type LegacyTerminalScrollbackSettingsUpdate = Partial<GlobalSettings> & {
  terminalScrollbackBytes?: unknown
  accentColor?: unknown
  modeTint?: unknown
}

export function sanitizeRendererSettingsUpdate(
  args: Partial<GlobalSettings>
): Partial<GlobalSettings> {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: This legacy field is removed before the typed update is returned.
  const {
    terminalScrollbackBytes: _legacyScrollbackBytes,
    accentColor: _retiredAccentColor,
    modeTint: _retiredModeTint,
    ...sanitizedArgs
  } = args as LegacyTerminalScrollbackSettingsUpdate
  void _legacyScrollbackBytes
  // Retired by mainCharacter; never persist them again.
  void _retiredAccentColor
  void _retiredModeTint
  // Plugin consent and enablement require main's reviewed-fingerprint handlers.
  // Account configuration must stop old writers and commit through the host account operation.
  delete sanitizedArgs.antigravityChatAuth
  delete sanitizedArgs.pluginConsents
  delete sanitizedArgs.disabledPlugins
  delete sanitizedArgs.pluginExternalHostGrants
  // Main-owned: frozen rollout cohorts and one-shot stamps are written only on load.
  delete sanitizedArgs.floatingWorkspaceInSettings
  delete sanitizedArgs.floatingTerminalDefaultedForAllUsers
  delete sanitizedArgs.worktreeCardStyleInSettings
  delete sanitizedArgs.workspaceBoardAvailable
  delete sanitizedArgs.orcaChatHistoryNoticeEligible
  // Telemetry identity, consent, and cohorts are main-owned.
  delete sanitizedArgs.telemetry
  if (
    'browserPasswordsFillRequiresReauth' in sanitizedArgs &&
    typeof sanitizedArgs.browserPasswordsFillRequiresReauth !== 'boolean'
  ) {
    delete sanitizedArgs.browserPasswordsFillRequiresReauth
  }
  if ('animeDecorations' in sanitizedArgs && typeof sanitizedArgs.animeDecorations !== 'boolean') {
    delete sanitizedArgs.animeDecorations
  }
  if ('showStatusBar' in sanitizedArgs && typeof sanitizedArgs.showStatusBar !== 'boolean') {
    delete sanitizedArgs.showStatusBar
  }
  if ('animeMotion' in sanitizedArgs && !isAnimeMotionLevel(sanitizedArgs.animeMotion)) {
    delete sanitizedArgs.animeMotion
  }
  if ('animeAmbient' in sanitizedArgs && typeof sanitizedArgs.animeAmbient !== 'boolean') {
    delete sanitizedArgs.animeAmbient
  }
  if ('animeDeskPet' in sanitizedArgs && typeof sanitizedArgs.animeDeskPet !== 'boolean') {
    delete sanitizedArgs.animeDeskPet
  }
  if ('launchSound' in sanitizedArgs && typeof sanitizedArgs.launchSound !== 'boolean') {
    delete sanitizedArgs.launchSound
  }
  if ('mainCharacter' in sanitizedArgs && !isMainCharacterId(sanitizedArgs.mainCharacter)) {
    delete sanitizedArgs.mainCharacter
  }
  delete sanitizedArgs.forkShellLayoutVersion
  for (const key of Object.values(NEW_TAB_MENU_LAYOUT_SETTING)) {
    if (key in sanitizedArgs) {
      sanitizedArgs[key] = normalizeNewTabMenuLayout(sanitizedArgs[key])
    }
  }
  return sanitizedArgs
}
