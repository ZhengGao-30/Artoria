// Layer 1 of the architect sandbox: the folder it runs in and the command it may run.
import { chmod, lstat, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// One folder for every run: the agent sees no project, no repo and no user files.
const agentModeArchitectFolder = (): string => join(tmpdir(), 'artoria-agent-mode-architect')

/** Creates the folder private to this user; a folder someone else planted (shared POSIX /tmp) is refused. */
export async function prepareAgentModeArchitectFolder(): Promise<string> {
  const cwd = agentModeArchitectFolder()
  await mkdir(cwd, { recursive: true, mode: 0o700 })
  const info = await lstat(cwd)
  if (!info.isDirectory() || info.isSymbolicLink()) {
    throw new Error(
      `The AI assistant folder ${cwd} is not a plain folder. Remove it and try again.`
    )
  }
  if (process.platform !== 'win32' && typeof process.getuid === 'function') {
    if (info.uid !== process.getuid()) {
      throw new Error(
        `The AI assistant folder ${cwd} belongs to another user. Remove it and try again.`
      )
    }
    if ((info.mode & 0o077) !== 0) {
      await chmod(cwd, 0o700)
    }
  }
  return cwd
}

function commandTokens(command: string): string[] {
  return [...command.matchAll(/"[^"]*"|'[^']*'|\S+/g)].map((match) => match[0])
}

/**
 * The saved command override this tool-free run may use. Claude's CLI keeps user flags (an MCP config, allowed
 * tools, a permission mode) ahead of the generated policy, so a Claude override with any flag falls back to the
 * default binary; Antigravity's flags are already stripped for tool-free runs.
 */
export function agentModeArchitectCommandOverride(
  agent: 'antigravity' | 'claude',
  override: string | undefined
): string | undefined {
  const trimmed = override?.trim()
  if (!trimmed) {
    return undefined
  }
  if (agent === 'claude' && commandTokens(trimmed).some((token) => token.startsWith('-'))) {
    return undefined
  }
  return trimmed
}
