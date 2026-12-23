import type { AcpLaunchSpec } from '../acp/launch/acp-launch-contract'
import { GEMINI_ACP_DIALECT } from '../acp/acp-dialects/gemini-dialect'
import { directoryAccountBinding } from '../acp/launch/acp-account-binding'
import { getManagedDataAccountService } from '../managed-data-accounts/service'
import { LAUNCH_ACCOUNT_GEMINI_HOME_ENV } from '../providers/accounts/launch-account-env'
import { hasAppEnvironment } from '../../shared/app-lifecycle/app-environment'
import { deliverGeminiInstructions } from '../acp/launch/acp-instructions'
import { agentSessionSetupFor } from '../../shared/agent-session/lifecycle/launch/agent-session-setup-commands'
import { hasReachedAppVersion } from '../../shared/app-lifecycle/identity/app-version'
import {
  resumeInvocationFromOptions,
  type StructuredAgentSessionHistory
} from '../native-chat/conversation-adoption/structured-agent-cli-conversations'
import {
  GEMINI_MODEL_LISTING_ARGS,
  GEMINI_MODEL_LISTING_MIN_VERSION,
  parseGeminiModelListing
} from './gemini-model-listing'

// Chats and terminals share Gemini's session store; `--resume` also takes `latest` or a list index.
const GEMINI_SESSION_HISTORY: StructuredAgentSessionHistory = {
  rowAgents: ['gemini'],
  rowSessionId: (link) => link.handle.nativeId,
  parseResumeArgs: (args) => {
    const invocation = resumeInvocationFromOptions(args, {
      targetless: [],
      markers: ['-r', '--resume']
    })
    return invocation?.target === 'latest' || /^\d+$/u.test(invocation?.target ?? '')
      ? { target: null }
      : invocation
  }
}

// Signed out, Gemini prints a manual sign-in URL, then reads the code from stdin, where ACP frames arrive.
function readGeminiSignInLine(line: string): string | null | undefined {
  const text = line.trim()
  if (!text.startsWith('https://accounts.google.com/')) {
    return undefined
  }
  const url = URL.parse(text)
  return url?.pathname === '/o/oauth2/v2/auth' &&
    url.searchParams.get('redirect_uri') === 'https://codeassist.google.com/authcode'
    ? text
    : null
}

// A home root: Gemini keeps its state in `.gemini` under it.
const GEMINI_ACCOUNT = directoryAccountBinding('GEMINI_CLI_HOME', (homePath) => homePath)

/** The same order as a terminal's: the dispatched account, the selected one, then the env's own. */
function withSelectedGeminiAccount(launchEnv: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return launchEnv[LAUNCH_ACCOUNT_GEMINI_HOME_ENV] || !hasAppEnvironment()
    ? launchEnv
    : { ...launchEnv, ...getManagedDataAccountService().launchEnvironment('gemini') }
}

export const GEMINI_LAUNCH_SPEC: AcpLaunchSpec = {
  agent: 'gemini',
  command: 'gemini',
  // No bypass flag; full access approves permission requests individually. The flag overrides a
  // saved `defaultApprovalMode`, which would otherwise approve edits while the chat shows Ask.
  args: () => ['--acp', '--approval-mode', 'default'],
  // Signed out, Gemini would otherwise open a browser on the chat host and wait for its sign-in.
  env: { NO_BROWSER: 'true' },
  dialect: GEMINI_ACP_DIALECT,
  loginCommand: agentSessionSetupFor('gemini')?.loginCommand ?? [],
  signIn: { read: readGeminiSignInLine },
  account: {
    ...GEMINI_ACCOUNT,
    resolve: (input) =>
      GEMINI_ACCOUNT.resolve({ ...input, launchEnv: withSelectedGeminiAccount(input.launchEnv) })
  },
  installDirectories: () => [],
  // 0.68.0 finishes replaying a loaded session before answering session/load; earlier releases
  // keep replaying after it, so old history could mix into the next turn.
  minimumVersions: ['0.68.0'],
  // 0.72.0 added `--list-models`; older releases list only inside a signed-in session, which
  // Gemini cannot delete, so their models come from live chats.
  modelDiscovery: {
    kind: 'command',
    args: GEMINI_MODEL_LISTING_ARGS,
    parse: parseGeminiModelListing,
    listingNamesConfiguredModel: false,
    supportsVersion: (version) => hasReachedAppVersion(version, GEMINI_MODEL_LISTING_MIN_VERSION)
  },
  instructions: deliverGeminiInstructions,
  instructionsInWorkspace: true,
  transcriptImport: null,
  sessionHistory: GEMINI_SESSION_HISTORY,
  // No session/close or delete: a naming task's session would stay in the user's Gemini history.
  keepsEverySession: true
}
