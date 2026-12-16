import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

export type PrivateBrowserCommand = {
  command: string
  args: string[]
}

type BrowserCandidate = {
  paths: readonly string[]
  argsForUrl: (url: string) => string[]
}

function windowsBrowserCandidates(env: NodeJS.ProcessEnv): BrowserCandidate[] {
  const roots = [
    env.ProgramFiles,
    env['ProgramFiles(x86)'],
    env.LocalAppData ?? env.LOCALAPPDATA
  ].filter((value): value is string => Boolean(value && value.trim()))

  const inRoots = (relative: string): string[] => roots.map((root) => join(root, relative))

  return [
    {
      paths: inRoots(join('Microsoft', 'Edge', 'Application', 'msedge.exe')),
      argsForUrl: (url) => ['--inprivate', url]
    },
    {
      paths: inRoots(join('Google', 'Chrome', 'Application', 'chrome.exe')),
      argsForUrl: (url) => ['--incognito', url]
    },
    {
      paths: inRoots(join('BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')),
      argsForUrl: (url) => ['--incognito', url]
    },
    {
      paths: inRoots(join('Mozilla Firefox', 'firefox.exe')),
      argsForUrl: (url) => ['-private-window', url]
    }
  ]
}

export function findPrivateBrowserCommand(
  url: string,
  platform: NodeJS.Platform = process.platform,
  pathExists: (path: string) => boolean = existsSync,
  env: NodeJS.ProcessEnv = process.env
): PrivateBrowserCommand | null {
  if (platform === 'win32') {
    for (const candidate of windowsBrowserCandidates(env)) {
      const match = candidate.paths.find((path) => pathExists(path))
      if (match) {
        return { command: match, args: candidate.argsForUrl(url) }
      }
    }
    return null
  }
  if (platform === 'darwin') {
    const chromeApp = '/Applications/Google Chrome.app'
    if (pathExists(chromeApp)) {
      return {
        command: 'open',
        args: ['-na', 'Google Chrome', '--args', '--incognito', url]
      }
    }
  }
  return null
}

async function openExternalWithOs(
  url: string,
  platform: NodeJS.Platform,
  spawnFn: typeof spawn
): Promise<void> {
  const [command, args] =
    platform === 'win32'
      ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
      : platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]]
  const child = spawnFn(command, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: platform === 'win32'
  })
  child.unref()
}

/**
 * Opens an HTTP(S) URL in an isolated Private/Incognito browser window when possible so
 * multi-account OAuth flows do not reuse cookies from the default browser profile.
 */
export async function openUrlInPrivateBrowser(
  rawUrl: string,
  deps: {
    platform?: NodeJS.Platform
    pathExists?: (path: string) => boolean
    env?: NodeJS.ProcessEnv
    spawnFn?: typeof spawn
    openExternal?: (url: string) => Promise<void>
  } = {}
): Promise<'private' | 'external' | 'invalid'> {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return 'invalid'
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return 'invalid'
  }
  const url = parsed.toString()
  const platform = deps.platform ?? process.platform
  const spawnFn = deps.spawnFn ?? spawn
  const openExternal =
    deps.openExternal ?? ((target: string) => openExternalWithOs(target, platform, spawnFn))
  const command = findPrivateBrowserCommand(
    url,
    platform,
    deps.pathExists ?? existsSync,
    deps.env ?? process.env
  )
  if (command) {
    try {
      const child = spawnFn(command.command, command.args, {
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      })
      child.on('error', () => {
        void openExternal(url).catch(() => {})
      })
      child.unref()
      return 'private'
    } catch {
      // Fall back to default browser below if direct launch fails.
    }
  }
  await openExternal(url)
  return 'external'
}
