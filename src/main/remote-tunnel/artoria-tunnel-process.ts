import type { ChildProcess, SpawnOptions } from 'node:child_process'
import { childProcessHasExited } from '@orca/process-host/process-tree-termination'
import type { TunnelProcessTree } from './artoria-tunnel-process-tree'

export type ArtoriaTunnelSpawnFn = (
  command: string,
  args: readonly string[],
  options: SpawnOptions
) => ChildProcess

export type TunnelStopTimeouts = {
  /** How long a polite stop may take before the process is killed. */
  graceMs: number
  /** How long a killed process may take to be gone before the stop counts as failed. */
  killMs: number
}

// The last output lines, which say why it ended, can arrive just after the exit.
const OUTPUT_DRAIN_MS = 250

/** One cloudflared run. It counts as stopped only once the process itself is known to be gone. */
export class TunnelProcess {
  /** The operating system refused to start it. */
  neverStarted = false
  private closed = false
  private treeKillFailed = false
  private stopping: Promise<boolean> | null = null
  private readonly waiters = new Set<() => void>()

  constructor(
    private readonly child: ChildProcess,
    private readonly tree: TunnelProcessTree,
    private readonly timeouts: TunnelStopTimeouts
  ) {
    child.once('exit', () => this.wake())
    child.once('close', () => {
      this.closed = true
      this.wake()
    })
    child.once('error', () => {
      // Without a pid it never started; with one this is a failed signal, and the process lives on.
      if (child.pid === undefined) {
        this.neverStarted = true
        this.closed = true
        this.wake()
      }
    })
  }

  hasStopped(): boolean {
    // `cloudflared` on PATH can be a launcher; its own exit says nothing about the program it started.
    return (
      this.closed ||
      (childProcessHasExited(this.child) && !this.treeKillFailed && !this.groupSurvives())
    )
  }

  private groupSurvives(): boolean {
    const { pid } = this.child
    return pid !== undefined && this.tree.group?.exists(pid) === true
  }

  /** Runs `listener` once, when the process has ended for any reason. */
  onEnded(listener: () => void): void {
    let notified = false
    const notify = (): void => {
      if (!notified) {
        notified = true
        listener()
      }
    }
    const check = (): void => {
      if (!this.hasStopped()) {
        this.waiters.add(check)
      } else if (this.closed) {
        notify()
      } else {
        this.waiters.add(check)
        // A tree kill can fail after the launcher's exit, so the answer may have changed.
        setTimeout(() => {
          if (this.hasStopped()) {
            notify()
          }
        }, OUTPUT_DRAIN_MS)
      }
    }
    check()
  }

  /** False means the process may still be running; calling again tries again. */
  stop(): Promise<boolean> {
    this.stopping ??= this.runStop().finally(() => {
      this.stopping = null
    })
    return this.stopping
  }

  /** For app exit, which cannot wait for an answer. */
  abandon(): void {
    if (!this.hasStopped()) {
      void this.requestExit()
    }
  }

  private wake(): void {
    const waiting = [...this.waiters]
    this.waiters.clear()
    for (const waiter of waiting) {
      waiter()
    }
  }

  private async requestExit(): Promise<void> {
    const pid = this.child.pid
    if (this.tree.killTree && pid !== undefined && !childProcessHasExited(this.child)) {
      this.treeKillFailed = !(await this.tree.killTree(pid).catch(() => false))
    }
    this.signal('SIGTERM')
  }

  private signal(signal: NodeJS.Signals): void {
    if (this.tree.group && this.groupSurvives()) {
      this.tree.group.signal(this.child, signal)
    } else if (!childProcessHasExited(this.child)) {
      try {
        this.child.kill(signal)
      } catch {
        /* already exited */
      }
    }
  }

  private async runStop(): Promise<boolean> {
    if (this.hasStopped()) {
      return true
    }
    await this.requestExit()
    if (await this.waitUntilStopped(this.timeouts.graceMs)) {
      return true
    }
    this.signal('SIGKILL')
    return this.waitUntilStopped(this.timeouts.killMs)
  }

  private waitUntilStopped(timeoutMs: number): Promise<boolean> {
    if (this.hasStopped()) {
      return Promise.resolve(true)
    }
    return new Promise((resolve) => {
      const check = (): void => {
        if (this.hasStopped()) {
          clearTimeout(timer)
          resolve(true)
        } else {
          this.waiters.add(check)
        }
      }
      const timer = setTimeout(() => {
        this.waiters.delete(check)
        resolve(this.hasStopped())
      }, timeoutMs)
      this.waiters.add(check)
    })
  }
}
