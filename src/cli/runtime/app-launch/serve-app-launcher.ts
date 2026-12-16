import { realpathSync } from 'node:fs'
import { delimiter, dirname, isAbsolute, join, relative } from 'node:path'
import { RuntimeClientError } from '../connection/types'
import { resolveLaunchUserDataPath } from '../profile/launch-user-data-path'
import { brandLinuxExecutableName } from '../../../shared/brand/brand-config'
import { appImageEphemeralRootOf } from '../../../shared/desktop-distribution/appimage/appimage-ephemeral-root'
import { isRunnableCommand } from '../../../shared/shell/command-resolution/cli-fs-reads'

/** A remote server’s Node-based CLI cannot start a local app server. */
export function canStartOrcaServer(env: NodeJS.ProcessEnv): boolean {
  const override = env.ORCA_APP_EXECUTABLE
  return (
    (typeof override === 'string' && override.trim().length > 0) || env.ELECTRON_RUN_AS_NODE === '1'
  )
}

/** deb/rpm link the Linux CLI under the package name (`orca-ide` upstream): a bare `orca` is often the screen reader. */
export function appCliName(platform: NodeJS.Platform): string {
  return platform === 'linux' ? brandLinuxExecutableName() : 'orca'
}

// A fork's in-app CLI registration still writes `orca-ide`, the name the real Orca's packages link.
const UPSTREAM_LINUX_CLI_NAME = 'orca-ide'
const UPSTREAM_LINUX_INSTALL_ROOTS = ['/opt/Orca/', '/opt/orca-ide/', '/opt/orca/']

function launchesUpstreamLinuxPackage(command: string): boolean {
  try {
    const target = realpathSync(command)
    return UPSTREAM_LINUX_INSTALL_ROOTS.some((root) => target.startsWith(root))
  } catch {
    return false
  }
}

const NOT_AN_APP_CLI =
  "This `orca` command isn't running from an installed Orca app. On a host Orca reaches over SSH, it belongs to that connection's server and can't start one of its own."

export function serverOnlyServeMessage(platform: NodeJS.Platform): string {
  return `${NOT_AN_APP_CLI} Install the Orca app on this machine and run \`${appCliName(platform)} serve\` from a plain login shell, or set ORCA_APP_EXECUTABLE to the Orca app executable.`
}

function serverOnlyServiceInstallMessage(platform: NodeJS.Platform): string {
  const name = appCliName(platform)
  return `Could not find the installed Orca app's \`${name}\` command on PATH. ${NOT_AN_APP_CLI} Install the Orca app on this machine, then run \`${name} serve service install\` from a plain login shell so the service uses the app's own profile, or pass --command <absolute path to the app's ${name}>.`
}

function isVersionScopedDir(dir: string, userData: string): boolean {
  const inside = relative(userData, dir)
  return (
    inside === '' ||
    (!inside.startsWith('..') && !isAbsolute(inside)) ||
    dir.includes('orcad-artifacts') ||
    appImageEphemeralRootOf(dir) !== null
  )
}

/** PATH for a persisted service: entries tied to one Orca version or AppImage launch are gone by its next start. */
export function resolveServicePath(env: NodeJS.ProcessEnv): string {
  const userData = resolveLaunchUserDataPath(env)
  const durable = (env.PATH ?? '')
    .split(delimiter)
    .filter((dir) => isAbsolute(dir) && !isVersionScopedDir(dir, userData))
  return durable.length > 0 ? durable.join(delimiter) : '/usr/bin:/bin'
}

/** The stable launcher on PATH: a version-specific executable would vanish with the next update. */
export function resolveServiceCommand(
  explicit: string | null,
  deps: { platform: NodeJS.Platform; env: NodeJS.ProcessEnv }
): string {
  const isExecutable = (path: string): boolean => isRunnableCommand(deps.platform, path)
  const userData = resolveLaunchUserDataPath(deps.env)
  if (explicit) {
    if (!isAbsolute(explicit) || !isExecutable(explicit)) {
      throw new RuntimeClientError(
        'invalid_argument',
        `--command must be an absolute path to an executable file: ${explicit}`
      )
    }
    if (isVersionScopedDir(dirname(explicit), userData)) {
      throw new RuntimeClientError(
        'invalid_argument',
        `--command points at a launcher tied to one Orca version, which the next update replaces: ${explicit}. Pass the installed Orca app's \`${appCliName(deps.platform)}\` instead.`
      )
    }
    return explicit
  }
  const findOnPath = (name: string, accept: (command: string) => boolean): string | null => {
    for (const dir of (deps.env.PATH ?? '').split(delimiter).filter(isAbsolute)) {
      const command = join(dir, name)
      // Profile and AppImage launchers point at files that disappear with an update.
      if (!isVersionScopedDir(dir, userData) && isExecutable(command) && accept(command)) {
        return command
      }
    }
    return null
  }
  const name = appCliName(deps.platform)
  const command =
    findOnPath(name, () => true) ??
    (deps.platform === 'linux' && name !== UPSTREAM_LINUX_CLI_NAME
      ? findOnPath(UPSTREAM_LINUX_CLI_NAME, (path) => !launchesUpstreamLinuxPackage(path))
      : null)
  if (command) {
    return command
  }
  throw new RuntimeClientError(
    'cli_not_found',
    canStartOrcaServer(deps.env)
      ? `Could not find the \`${name}\` command on PATH. Install it from Orca Settings, or pass --command <absolute path>.`
      : serverOnlyServiceInstallMessage(deps.platform)
  )
}
