import {
  CLAUDE_INJECTED_CONFIG_DIR_ENV,
  CLAUDE_PROFILE_POINTER_ENV,
  CLAUDE_USER_CONFIG_DIR_ENV
} from '../../../shared/agent-accounts/claude/claude-profile-routing'

// Markers survive the host-selection routing and auth patches that rewrite CLAUDE_CONFIG_DIR/CODEX_HOME/GEMINI_CLI_HOME.
export const LAUNCH_ACCOUNT_CLAUDE_DIR_ENV = 'ORCA_LAUNCH_ACCOUNT_CLAUDE_CONFIG_DIR'
const LAUNCH_CLAUDE_SYSTEM_DEFAULT_ENV = 'ORCA_LAUNCH_ACCOUNT_CLAUDE_SYSTEM_DEFAULT'
export const LAUNCH_ACCOUNT_CODEX_HOME_ENV = 'ORCA_LAUNCH_ACCOUNT_CODEX_HOME'
export const LAUNCH_ACCOUNT_GEMINI_HOME_ENV = 'ORCA_LAUNCH_ACCOUNT_GEMINI_HOME'

export function launchAccountClaudeEnv(home: string): Record<string, string> {
  return { CLAUDE_CONFIG_DIR: home, [LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]: home }
}

/** Keeps a launch on the System default login while the host has another account selected. */
export function launchSystemDefaultClaudeEnv(): Record<string, string> {
  return { [LAUNCH_CLAUDE_SYSTEM_DEFAULT_ENV]: '1' }
}

export function launchAccountCodexEnv(home: string): Record<string, string> {
  return { CODEX_HOME: home, [LAUNCH_ACCOUNT_CODEX_HOME_ENV]: home }
}

export function launchAccountGeminiEnv(home: string): Record<string, string> {
  return { GEMINI_CLI_HOME: home, [LAUNCH_ACCOUNT_GEMINI_HOME_ENV]: home }
}

function deleteIfDispatched(env: Record<string, string>, key: string, dispatched?: string): void {
  if (dispatched && env[key] === dispatched) {
    delete env[key]
  }
}

/** Last step of PTY env assembly: a dispatched account outranks the host's selected one. */
export function applyLaunchAccountOverride(env: Record<string, string>, isWsl: boolean): void {
  const claudeDir = env[LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]
  const claudeSystemDefault = env[LAUNCH_CLAUDE_SYSTEM_DEFAULT_ENV]
  const codexHome = env[LAUNCH_ACCOUNT_CODEX_HOME_ENV]
  const geminiHome = env[LAUNCH_ACCOUNT_GEMINI_HOME_ENV]
  delete env[LAUNCH_ACCOUNT_CLAUDE_DIR_ENV]
  delete env[LAUNCH_CLAUDE_SYSTEM_DEFAULT_ENV]
  delete env[LAUNCH_ACCOUNT_CODEX_HOME_ENV]
  delete env[LAUNCH_ACCOUNT_GEMINI_HOME_ENV]
  if (isWsl) {
    // A host account folder means nothing in the guest: drop it so the guest's own routing decides.
    deleteIfDispatched(env, 'CLAUDE_CONFIG_DIR', claudeDir)
    deleteIfDispatched(env, 'CODEX_HOME', codexHome)
    deleteIfDispatched(env, 'ORCA_CODEX_HOME', codexHome)
    deleteIfDispatched(env, 'GEMINI_CLI_HOME', geminiHome)
    return
  }
  if (claudeDir) {
    env.CLAUDE_CONFIG_DIR = claudeDir
    // Not injected, so the claude shell function keeps it instead of following the selection pointer.
    delete env[CLAUDE_INJECTED_CONFIG_DIR_ENV]
  }
  if (claudeSystemDefault) {
    // Without the pointer, the claude shell function keeps this folder too.
    delete env[CLAUDE_PROFILE_POINTER_ENV]
    delete env[CLAUDE_INJECTED_CONFIG_DIR_ENV]
    delete env.CLAUDE_CONFIG_DIR
    const own = env[CLAUDE_USER_CONFIG_DIR_ENV]
    if (own) {
      env.CLAUDE_CONFIG_DIR = own
    }
  }
  if (codexHome) {
    env.CODEX_HOME = codexHome
    // Shell startup restores CODEX_HOME from this.
    env.ORCA_CODEX_HOME = codexHome
  }
  if (geminiHome) {
    env.GEMINI_CLI_HOME = geminiHome
  }
}
