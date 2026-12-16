import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { readClaudeFolderLoginAsync } from './claude-account-folder'
import {
  CLAUDE_PROFILE_UNREACHABLE_MESSAGE,
  resolveClaudeSignInLogin,
  type ClaudeSignInLoginSources
} from './claude-sign-in-login-resolution'

const roots: string[] = []
afterEach(() => roots.splice(0).forEach((root) => rmSync(root, { recursive: true, force: true })))

function folderWithState(state: Record<string, unknown>) {
  const root = mkdtempSync(join(tmpdir(), 'claude-sign-in-login-'))
  roots.push(root)
  const stateFile = join(root, '.claude.json')
  writeFileSync(stateFile, JSON.stringify(state))
  return { folder: { configDir: root, readPath: root }, stateFile }
}

function sources(overrides: Partial<ClaudeSignInLoginSources>): ClaudeSignInLoginSources {
  return {
    readStateLogin: readClaudeFolderLoginAsync,
    readAccessToken: async () => 'token',
    fetchProfile: async () => {
      throw new Error('offline')
    },
    wait: async () => {},
    ...overrides
  }
}

it('resolves a login Claude left without oauthAccount from the profile and records it', async () => {
  const { folder, stateFile } = folderWithState({ projects: { '/repo': {} } })
  const login = await resolveClaudeSignInLogin(
    folder,
    stateFile,
    'not signed in',
    sources({
      fetchProfile: async () => ({
        account: { uuid: 'acct-1', email: 'me@example.test' },
        organization: { uuid: 'org-1', name: 'Team' }
      })
    })
  )
  expect(login).toEqual({
    email: 'me@example.test',
    organizationUuid: 'org-1',
    organizationName: 'Team'
  })
  const written = JSON.parse(readFileSync(stateFile, 'utf8'))
  expect(written.projects).toEqual({ '/repo': {} })
  expect(written.oauthAccount.emailAddress).toBe('me@example.test')
  expect((await readClaudeFolderLoginAsync(stateFile))?.email).toBe('me@example.test')
})

it('reports an unfinished sign-in when the folder holds no token', async () => {
  const { folder, stateFile } = folderWithState({})
  await expect(
    resolveClaudeSignInLogin(
      folder,
      stateFile,
      'not signed in',
      sources({ readAccessToken: async () => null })
    )
  ).rejects.toThrow('not signed in')
})

it('names the network when a stored login cannot be identified', async () => {
  const { folder, stateFile } = folderWithState({})
  await expect(
    resolveClaudeSignInLogin(folder, stateFile, 'not signed in', sources({}))
  ).rejects.toThrow(CLAUDE_PROFILE_UNREACHABLE_MESSAGE)
})
