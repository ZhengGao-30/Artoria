import type { ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import type { ArtoriaTunnelSpawnFn } from '../artoria-tunnel-process'
import type { CloudflaredReleaseAsset } from '../cloudflared-release'

export class FakeChildProcess extends EventEmitter {
  readonly stdout = new PassThrough()
  readonly stderr = new PassThrough()
  exitCode: number | null = null
  signalCode: NodeJS.Signals | null = null
  killed = false
  pid: number | undefined = 4242
  readonly signals: (NodeJS.Signals | number | undefined)[] = []

  private readonly autoExitOnKill: boolean

  constructor(options: { autoExitOnKill?: boolean } = {}) {
    super()
    this.autoExitOnKill = options.autoExitOnKill ?? true
  }

  kill(signal?: NodeJS.Signals | number): boolean {
    this.killed = true
    this.signals.push(signal)
    if (this.autoExitOnKill && this.exitCode === null && this.signalCode === null) {
      this.signalCode = typeof signal === 'string' ? signal : 'SIGTERM'
      queueMicrotask(() => {
        this.emit('exit', null, this.signalCode)
        this.emit('close', null, this.signalCode)
      })
    }
    return true
  }

  finish(code: number, signal: NodeJS.Signals | null = null): void {
    this.exitCode = code
    this.signalCode = signal
    this.emit('exit', code, signal)
    this.emit('close', code, signal)
  }

  asChildProcess(): ChildProcess {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: Test double implements the exact ChildProcess surface ArtoriaTunnelManager uses.
    return this as unknown as ChildProcess
  }
}

/** Answers the `--version` probe itself, and hands every other command to `run`. */
export function spawnWithProbe(
  onPath: boolean,
  run: (command: string, args: readonly string[]) => FakeChildProcess
): ArtoriaTunnelSpawnFn {
  return (command, args) => {
    if (args[0] !== '--version') {
      return run(command, args).asChildProcess()
    }
    const probe = new FakeChildProcess()
    queueMicrotask(() =>
      onPath ? probe.finish(0) : probe.emit('error', new Error('spawn cloudflared ENOENT'))
    )
    return probe.asChildProcess()
  }
}

function sha256(bytes: string | Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/** A release whose pinned digests match these bytes. */
export function fakeRelease(
  download: string | Uint8Array,
  options: { archive?: 'none' | 'tgz'; binary?: string; url?: string } = {}
): CloudflaredReleaseAsset {
  return {
    url: options.url ?? 'https://releases.invalid/cloudflared',
    archive: options.archive ?? 'none',
    downloadBytes: Buffer.byteLength(download),
    downloadSha256: sha256(download),
    binarySha256: sha256(options.binary ?? download)
  }
}
