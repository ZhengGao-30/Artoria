import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { lazyZodSchema } from '../../../shared/schema/lazy-zod-schema'
import { updateClaudeGlobalConfig } from '../../claude/configuration/claude-folder-trust-file'
import { readClaudeOAuthCredentials } from '../../rate-limits/providers/claude/claude-oauth-credentials'
import { requestClaudeOAuthEndpoint } from '../../rate-limits/providers/claude/claude-oauth-usage-request'
import { readClaudeFolderLoginAsync, type ClaudeFolderLogin } from './claude-account-folder'

const PROFILE_URL = 'https://api.anthropic.com/api/oauth/profile'
const STATE_POLL_DELAYS_MS = [250, 500, 750] as const

export const CLAUDE_PROFILE_UNREACHABLE_MESSAGE =
  'Claude saved the sign-in, but its account details could not be loaded from Anthropic. Check your network or proxy settings, then add the account again.'

const profileSchema = lazyZodSchema(() =>
  z.object({
    account: z.object({
      uuid: z.string().optional(),
      email: z.string().trim().min(1),
      display_name: z.string().nullish()
    }),
    organization: z.object({ uuid: z.string().nullish(), name: z.string().nullish() }).nullish()
  })
)

type ClaudeOAuthProfile = z.infer<typeof profileSchema>

export type ClaudeSignInLoginSources = {
  readStateLogin: (stateFile: string) => Promise<ClaudeFolderLogin | null>
  readAccessToken: (folder: ClaudeSignInFolder) => Promise<string | null>
  fetchProfile: (token: string, folder: ClaudeSignInFolder) => Promise<unknown>
  wait: (ms: number) => Promise<unknown>
}

export type ClaudeSignInFolder = { configDir: string; readPath: string }

const defaultSources: ClaudeSignInLoginSources = {
  readStateLogin: readClaudeFolderLoginAsync,
  readAccessToken: async (folder) =>
    (
      await readClaudeOAuthCredentials({
        credentialsFileConfigDir: folder.readPath,
        keychainConfigDir: folder.configDir
      })
    ).token,
  fetchProfile: async (token, folder) => {
    const response = await requestClaudeOAuthEndpoint(PROFILE_URL, token, {}, undefined, {
      configDir: folder.readPath
    })
    if (!response.ok) {
      throw new Error(`Claude profile request failed with HTTP ${response.status}`)
    }
    return response.json()
  },
  wait: (ms) => delay(ms)
}

function toLogin(profile: ClaudeOAuthProfile): ClaudeFolderLogin {
  return {
    email: profile.account.email,
    organizationUuid: profile.organization?.uuid?.trim() || null,
    organizationName: profile.organization?.name?.trim() || null
  }
}

/**
 * Claude Code records `oauthAccount` only when its own post-login profile fetch succeeds, so a
 * slow or proxied network can leave a signed-in folder without an email. Fetch it from the stored token.
 */
export async function resolveClaudeSignInLogin(
  folder: ClaudeSignInFolder,
  stateFile: string,
  notSignedInMessage: string,
  sources: ClaudeSignInLoginSources = defaultSources
): Promise<ClaudeFolderLogin> {
  const recorded = await sources.readStateLogin(stateFile)
  if (recorded) {
    return recorded
  }
  const token = await sources.readAccessToken(folder).catch(() => null)
  if (!token) {
    throw new Error(notSignedInMessage)
  }
  for (const ms of STATE_POLL_DELAYS_MS) {
    await sources.wait(ms)
    const late = await sources.readStateLogin(stateFile)
    if (late) {
      return late
    }
  }
  let profile: unknown
  try {
    profile = await sources.fetchProfile(token, folder)
  } catch (error) {
    console.warn('[claude-accounts] Could not fetch the Claude profile after login:', String(error))
    throw new Error(CLAUDE_PROFILE_UNREACHABLE_MESSAGE)
  }
  const parsed = profileSchema.safeParse(profile)
  if (!parsed.success) {
    throw new Error(CLAUDE_PROFILE_UNREACHABLE_MESSAGE)
  }
  const login = toLogin(parsed.data)
  // Record it as Claude would, so later folder reads and Claude itself agree on the account.
  await updateClaudeGlobalConfig(stateFile, (config) =>
    readOAuthEmail(config)
      ? { kind: 'unchanged' }
      : { kind: 'changed', config: { ...config, oauthAccount: oauthAccountOf(parsed.data) } }
  ).catch((error: unknown) =>
    console.warn('[claude-accounts] Could not record the Claude account in its folder:', error)
  )
  return login
}

function readOAuthEmail(config: Record<string, unknown>): string | null {
  const account = config.oauthAccount
  return account && typeof account === 'object' && 'emailAddress' in account
    ? typeof account.emailAddress === 'string' && account.emailAddress.trim()
      ? account.emailAddress
      : null
    : null
}

function oauthAccountOf(profile: ClaudeOAuthProfile): Record<string, unknown> {
  return {
    ...(profile.account.uuid ? { accountUuid: profile.account.uuid } : {}),
    emailAddress: profile.account.email,
    ...(profile.organization?.uuid ? { organizationUuid: profile.organization.uuid } : {}),
    ...(profile.organization?.name ? { organizationName: profile.organization.name } : {}),
    ...(profile.account.display_name ? { displayName: profile.account.display_name } : {})
  }
}
