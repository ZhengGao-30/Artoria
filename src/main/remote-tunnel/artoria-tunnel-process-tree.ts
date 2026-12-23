import type { ChildProcess } from 'node:child_process'
import { processGroupExists, signalProcessTree } from '@orca/process-host/process-tree-termination'
import { terminateWindowsProcessTree } from '../pty/process-retirement/windows-process-tree-kill'

/** Resolves true only when the whole process tree was killed. */
export type TunnelTreeKiller = (pid: number) => Promise<boolean>

/** Everything a run started on macOS and Linux, where the run leads its own process group. */
export type TunnelProcessGroup = {
  signal: (child: ChildProcess, signal: NodeJS.Signals) => void
  exists: (pid: number) => boolean
}

/** `cloudflared` on PATH can be a launcher, so ending only the process Artoria started is not enough. */
export type TunnelProcessTree = {
  killTree: TunnelTreeKiller | null
  group: TunnelProcessGroup | null
}

const POSIX_GROUP: TunnelProcessGroup = {
  signal: (child, signal) => {
    void signalProcessTree(child, signal)
  },
  exists: processGroupExists
}

export function tunnelProcessTree(platform: NodeJS.Platform): TunnelProcessTree {
  return platform === 'win32'
    ? {
        killTree: (pid) => terminateWindowsProcessTree(pid, { site: 'remote-tunnel-stop' }),
        group: null
      }
    : { killTree: null, group: POSIX_GROUP }
}
