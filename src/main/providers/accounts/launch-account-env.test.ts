import { expect, it } from 'vitest'
import {
  applyLaunchAccountOverride,
  launchAccountClaudeEnv,
  launchAccountCodexEnv,
  launchAccountGeminiEnv
} from './launch-account-env'

it('gives a WSL pane none of the dispatched host account folders, keeping guest routing', () => {
  const env = {
    ...launchAccountClaudeEnv('C:\\Users\\u\\claude-b'),
    ...launchAccountCodexEnv('C:\\Users\\u\\codex-b'),
    ...launchAccountGeminiEnv('C:\\Users\\u\\gemini-b'),
    ORCA_CODEX_HOME: 'C:\\Users\\u\\codex-b',
    ORCA_CLAUDE_PROFILE_POINTER: '~/.orca/claude-pointer'
  }
  applyLaunchAccountOverride(env, true)
  expect(env).toEqual({ ORCA_CLAUDE_PROFILE_POINTER: '~/.orca/claude-pointer' })

  const guestRouted = {
    ...launchAccountClaudeEnv('C:\\Users\\u\\claude-b'),
    CLAUDE_CONFIG_DIR: '/home/u/.orca/claude-a',
    ORCA_CLAUDE_INJECTED_CONFIG_DIR: '/home/u/.orca/claude-a'
  }
  applyLaunchAccountOverride(guestRouted, true)
  expect(guestRouted).toEqual({
    CLAUDE_CONFIG_DIR: '/home/u/.orca/claude-a',
    ORCA_CLAUDE_INJECTED_CONFIG_DIR: '/home/u/.orca/claude-a'
  })

  const hostGemini = {
    ...launchAccountGeminiEnv('C:\\Users\\u\\gemini-b')
  }
  applyLaunchAccountOverride(hostGemini, false)
  expect(hostGemini).toEqual({
    GEMINI_CLI_HOME: 'C:\\Users\\u\\gemini-b'
  })
})
