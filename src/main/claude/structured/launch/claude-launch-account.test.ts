import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CLAUDE_INJECTED_CONFIG_DIR_ENV,
  CLAUDE_PROFILE_POINTER_ENV
} from '../../../../shared/agent-accounts/claude/claude-profile-routing'
import type { ClaudeManagedAccount } from '../../../../shared/agent-accounts/managed-account-types'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { ORCAD_WSL_HOST_ENV } from '../../../../shared/remote-runtime/serve-supervisor/orcad-server-launch-env'
import { installClaudeProfileRouter } from '../../../claude-accounts/profiles/routing/claude-profile-installed-router'
import { ClaudeProfileRouter } from '../../../claude-accounts/profiles/routing/claude-profile-router'
import { claudeStateFile } from '../../../claude-accounts/sign-in/claude-account-folder'
import { getLaunchAccountInFlight } from '../../../providers/accounts/launch-account-inflight'
import {
  cleanUpLaunchAccounts,
  savedWorkerChat
} from '../../../providers/accounts/launch-account.test-fixture'
import { agentSessionRecordFixture } from '../../../native-chat/testing/agent-session-record-test-fixture'
import { createClaudeStructuredLaunchResolver } from '../../../runtime/agent-session/launch/structured-agent-launch-composition.test-support'
import { claudeProfileMarkerPath } from '../../../claude-accounts/profiles/claude-profile-paths'
import {
  claudeLaunchKeepsRecordAccount,
  followsDesktopClaudeSelection,
  prepareClaudeLaunchAccount,
  refuseRemovedClaudeWorkerAccount,
  withClaudeLaunchAccountPin
} from './claude-launch-account'
import { claudeLaunchResumesTranscript } from './claude-structured-launch-home'

describe('Claude chat resume on a desktop-managed WSL host', () => {
  const savedHome = '/home/wsl/.local/share/orca/claude-profiles/previous/home'
  const managedHome = '/home/wsl/.local/share/orca/claude-profiles/selected/home'
  const systemHome = join(homedir(), '.claude')

  it('uses the desktop selection for both the probe and the restart', async () => {
    const managed = { CLAUDE_CONFIG_DIR: managedHome }
    expect((await prepareClaudeLaunchAccount(undefined, managed, savedHome, true)).home).toBe(
      managedHome
    )

    expect((await prepareClaudeLaunchAccount(undefined, {}, savedHome, true)).home).toBe(systemHome)
    expect(await withClaudeLaunchAccountPin(undefined, {}, savedHome, true)).toEqual({})
    expect((await prepareClaudeLaunchAccount(undefined, {}, savedHome)).home).toBe(savedHome)
  })

  it.each([
    { login: 'System default', home: systemHome, configDir: null },
    { login: 'its saved account', home: savedHome, configDir: savedHome }
  ])('starts a kept chat on $login, without the folder the desktop selected', async (kept) => {
    const env: Record<string, string> = { CLAUDE_CONFIG_DIR: managedHome }
    expect(await prepareClaudeLaunchAccount(undefined, env, kept.home, true, true)).toEqual({
      route: 'system',
      home: kept.home,
      configDir: kept.configDir
    })
    expect(env.CLAUDE_CONFIG_DIR ?? null).toBe(kept.configDir)
  })

  it('keeps the saved account unless a WSL host received the desktop selection', async () => {
    const pointer = { [CLAUDE_PROFILE_POINTER_ENV]: '~/.orca/claude-profile' }
    const wslHost = { [ORCAD_WSL_HOST_ENV]: '1', WSL_DISTRO_NAME: 'Ubuntu' }
    const launchHome = async (...gate: Parameters<typeof followsDesktopClaudeSelection>) =>
      (
        await prepareClaudeLaunchAccount(
          undefined,
          {},
          savedHome,
          await followsDesktopClaudeSelection(...gate)
        )
      ).home

    expect(await launchHome(pointer, wslHost, 'linux')).toBe(systemHome)
    expect(await launchHome(undefined, wslHost, 'linux')).toBe(savedHome)
    expect(await launchHome(pointer, { WSL_DISTRO_NAME: 'Ubuntu' }, 'linux')).toBe(savedHome)
    expect(await launchHome(pointer, wslHost, 'win32')).toBe(savedHome)
  })

  it.each(['last-message', null])(
    'resumes shared history and refuses history available only under the previous account (leaf %s)',
    async (leafUuid) => {
      const input = {
        router: undefined,
        leafUuid,
        providerSessionId: 'existing-chat',
        claudeConfigDir: systemHome,
        recordHome: savedHome,
        followDesktopSelection: true
      }
      await expect(
        claudeLaunchResumesTranscript({
          ...input,
          hasTranscript: async ({ claudeConfigDir }) => claudeConfigDir === systemHome
        })
      ).resolves.toBe(true)
      await expect(
        claudeLaunchResumesTranscript({
          ...input,
          hasTranscript: async ({ claudeConfigDir }) => claudeConfigDir === savedHome
        })
      ).rejects.toThrow('claude transcript is not in the selected account')
    }
  )
})

describe('Claude chat dispatched to a saved account other than the selected one', () => {
  const roots: string[] = []
  afterEach(() => {
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true })
    }
  })

  /** Account 1 is the host's selection; accounts 1 and 2 are both signed in. */
  function savedAccounts({
    setupSucceeds = true,
    setupEnds = Promise.resolve(),
    signedIn = ['account1', 'account2']
  } = {}) {
    const root = mkdtempSync(join(tmpdir(), 'orca-claude-launch-'))
    roots.push(root)
    const settings = getDefaultSettings(root)
    settings.claudeManagedAccounts = ['account1', 'account2'].map((id): ClaudeManagedAccount => ({
      id,
      email: `${id}@example.test`,
      authMethod: 'subscription-oauth',
      managedAuthPath: '',
      createdAt: 1,
      updatedAt: 1,
      lastAuthenticatedAt: 1
    }))
    settings.activeClaudeManagedAccountId = 'account1'
    settings.activeClaudeManagedAccountIdsByRuntime = { host: 'account1', wsl: {} }
    const router = new ClaudeProfileRouter({
      getSettings: () => settings,
      dataRoot: root,
      userHome: root,
      env: {},
      refreshWaitMs: 20,
      runSetup: async ({ profile }) => {
        await setupEnds
        if (!setupSucceeds) {
          throw new Error('setup failed')
        }
        mkdirSync(profile.home, { recursive: true })
        writeFileSync(claudeProfileMarkerPath(profile), '')
        return { outcome: 'prepared', surfaces: {}, warnings: [] }
      }
    })
    for (const { id, email } of settings.claudeManagedAccounts) {
      if (!signedIn.includes(id)) {
        continue
      }
      mkdirSync(router.accountHome(id), { recursive: true })
      writeFileSync(
        claudeStateFile(router.accountHome(id), root),
        JSON.stringify({ oauthAccount: { emailAddress: email } })
      )
    }
    return {
      router,
      settings,
      account1Home: router.accountHome('account1'),
      account2Home: router.accountHome('account2')
    }
  }

  it('launches on the account the chat was given, never on the selected account', async () => {
    const { router, account1Home, account2Home } = savedAccounts()
    const env: Record<string, string> = { [CLAUDE_INJECTED_CONFIG_DIR_ENV]: account1Home }
    expect(await prepareClaudeLaunchAccount(router, env, account2Home, false, true)).toEqual({
      route: 'managed',
      accountId: 'account2',
      home: account2Home
    })
    expect(env.CLAUDE_CONFIG_DIR).toBe(account2Home)
    // An injected folder would let a nested shell follow the selection back to account 1.
    expect(env).not.toHaveProperty(CLAUDE_INJECTED_CONFIG_DIR_ENV)
    expect(Object.values(env)).not.toContain(account1Home)

    const pinned = await withClaudeLaunchAccountPin(router, {}, account2Home, false, true)
    expect(pinned.CLAUDE_CONFIG_DIR).toBe(account2Home)
  })

  it('stays on that account when refreshing its folder fails', async () => {
    const { router, account2Home } = savedAccounts({ setupSucceeds: false })
    const env: Record<string, string> = {}
    expect(await prepareClaudeLaunchAccount(router, env, account2Home, false, true)).toMatchObject({
      accountId: 'account2',
      home: account2Home
    })
    expect(env.CLAUDE_CONFIG_DIR).toBe(account2Home)
  })

  it('follows the selection for an ordinary chat and for a removed account', async () => {
    const { router, settings, account2Home } = savedAccounts()
    expect(await prepareClaudeLaunchAccount(router, {}, account2Home)).toMatchObject({
      accountId: 'account1'
    })
    settings.claudeManagedAccounts = settings.claudeManagedAccounts.filter(
      (account) => account.id !== 'account2'
    )
    expect(await prepareClaudeLaunchAccount(router, {}, account2Home, false, true)).toMatchObject({
      accountId: 'account1'
    })
  })

  it('launches on the saved account when its recorded folder path is outdated', async () => {
    const { router, account2Home } = savedAccounts()
    const oldHome = join('/older-data', 'claude-profiles', 'account2', 'home')
    const env: Record<string, string> = {}
    expect(await prepareClaudeLaunchAccount(router, env, oldHome, false, true)).toEqual({
      route: 'managed',
      accountId: 'account2',
      home: account2Home
    })
    expect(env.CLAUDE_CONFIG_DIR).toBe(account2Home)
    const pinned = await withClaudeLaunchAccountPin(router, {}, oldHome, false, true)
    expect(pinned.CLAUDE_CONFIG_DIR).toBe(account2Home)
  })

  it('does not wait for folder setup that never ends when the folder holds a login', async () => {
    const { router, account2Home } = savedAccounts({ setupEnds: new Promise<void>(() => {}) })
    expect(await prepareClaudeLaunchAccount(router, {}, account2Home, false, true)).toMatchObject({
      accountId: 'account2',
      home: account2Home
    })
  })

  it('waits for the whole setup of an account that never ran before', async () => {
    let finish = (): void => {}
    const { router, account2Home } = savedAccounts({
      setupEnds: new Promise<void>((resolve) => (finish = resolve)),
      signedIn: ['account1']
    })
    let launched = false
    const launch = prepareClaudeLaunchAccount(router, {}, account2Home, false, true).then(
      (used) => {
        launched = true
        return used
      }
    )
    // Five times the wait a prepared folder gets.
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(launched).toBe(false)
    finish()
    expect(await launch).toMatchObject({ accountId: 'account2', home: account2Home })
  })

  it('refuses a worker whose removed account it still owes work on, and only that worker', () => {
    const WORKER = '9412200c-0000-4000-8000-000000000001'
    const { db, dispatchId } = savedWorkerChat(WORKER)
    try {
      const { router, settings, account2Home } = savedAccounts()
      const location = {
        executionHostId: 'local' as const,
        wslDistro: null,
        workspaceId: 'workspace-1',
        workspaceKind: 'git-worktree' as const
      }
      const refuse = (sessionId: string): void =>
        refuseRemovedClaudeWorkerAccount(router, { sessionId, location }, account2Home)
      expect(() => refuse(WORKER)).not.toThrow()

      settings.claudeManagedAccounts = settings.claudeManagedAccounts.slice(0, 1)
      let refused: unknown
      try {
        refuse(WORKER)
      } catch (error) {
        refused = error
      }
      expect(refused).toMatchObject({ reason: 'claudeAccountFolderMissing' })
      expect(String(refused)).not.toContain('@')
      expect(() => refuse('9412200c-0000-4000-8000-000000000002')).not.toThrow()

      db.failWorkerStart(dispatchId, 'agent_readiness', 'stopped')
      expect(() => refuse(WORKER)).not.toThrow()
    } finally {
      cleanUpLaunchAccounts()
    }
  })

  it.each([{ host: 'desktop' }, { host: 'WSL' }])(
    'starts no agent for a worker whose account was removed while it owes work ($host host)',
    async ({ host }) => {
      const WORKER = '9412200c-0000-4000-8000-000000000001'
      savedWorkerChat(WORKER)
      const { router, settings, account2Home } = savedAccounts()
      settings.claudeManagedAccounts = settings.claudeManagedAccounts.slice(0, 1)
      if (host === 'desktop') {
        installClaudeProfileRouter(router)
      } else {
        // No router there: the desktop has deleted the removed account's folder.
        rmSync(account2Home, { recursive: true })
      }
      const record = agentSessionRecordFixture({
        sessionId: WORKER,
        provider: 'claude',
        accountHome: { variable: 'CLAUDE_CONFIG_DIR', path: account2Home }
      })
      const launch = createClaudeStructuredLaunchResolver({
        store: { getRecord: () => record, pinLaunchDirectory: async () => record },
        resolveWorkspacePath: async () => roots[0],
        resolveInheritedEnv: async () => ({ PATH: '/usr/bin' }),
        resolveLaunchArgs: () => [],
        resolveCommand: async () => ({ command: '/usr/bin/claude', prefixArgs: [] }),
        resolveAuthPolicy: () => ({ account: 'system' })
      })
      try {
        await expect(
          launch({
            identity: {
              sessionId: WORKER,
              workspaceId: 'workspace-1',
              hostId: 'local',
              agent: 'claude',
              providerHandle: null
            }
          })
        ).rejects.toMatchObject({ reason: 'claudeAccountFolderMissing' })
      } finally {
        installClaudeProfileRouter(undefined)
        cleanUpLaunchAccounts()
      }
    }
  )

  it('keeps the account only for chats that dispatch placed there', () => {
    const { router, account2Home } = savedAccounts()
    const keeps = (sessionId: string): boolean =>
      claudeLaunchKeepsRecordAccount({
        router,
        record: {
          sessionId,
          provider: 'claude',
          accountHome: { variable: 'CLAUDE_CONFIG_DIR', path: account2Home },
          location: {
            executionHostId: 'local',
            wslDistro: null,
            workspaceId: 'workspace-1',
            workspaceKind: 'git-worktree'
          }
        },
        keptHome: null,
        overlay: undefined
      })
    getLaunchAccountInFlight().markDispatchedSession('dispatched-chat')
    try {
      expect(keeps('dispatched-chat')).toBe(true)
      expect(keeps('ordinary-chat')).toBe(false)
    } finally {
      getLaunchAccountInFlight().unmarkDispatchedSession('dispatched-chat')
    }
  })
})
