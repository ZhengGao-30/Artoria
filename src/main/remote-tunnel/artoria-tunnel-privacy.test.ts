import type { SpawnOptions } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { classifyTunnelOutput } from './artoria-tunnel-failure'
import { ArtoriaTunnelManager } from './artoria-tunnel-manager'
import { tunnelProcessEnv } from './artoria-tunnel-process-env'
import { FakeChildProcess, spawnWithProbe } from './testing/fake-cloudflared'

describe('what the public tunnel lets out', () => {
  let userDataPath: string

  beforeEach(() => {
    userDataPath = mkdtempSync(join(tmpdir(), 'artoria-tunnel-privacy-'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    rmSync(userDataPath, { recursive: true, force: true })
  })

  it('sends windows a classified error, never cloudflared output', async () => {
    const child = new FakeChildProcess()
    const manager = new ArtoriaTunnelManager({
      userDataPath,
      platform: 'linux',
      arch: 'x64',
      spawnProcess: spawnWithProbe(true, () => {
        queueMicrotask(() => {
          child.stderr.write('ERR cannot read /home/person/.cloudflared/cert.pem token=eyJhIjoi\n')
          child.finish(1)
        })
        return child
      })
    })
    const sent: string[] = []
    manager.onStatusChanged((status) => sent.push(JSON.stringify(status)))
    const status = await manager.start(6768)

    expect(status).toMatchObject({
      state: 'error',
      errorCode: 'exited',
      errorMessage: 'cloudflared closed unexpectedly.'
    })
    expect(sent.join('\n')).not.toMatch(/person|cert\.pem|eyJhIjoi/)
  })

  it('hides the path when the program cannot be started', async () => {
    const child = new FakeChildProcess()
    child.pid = undefined
    const manager = new ArtoriaTunnelManager({
      userDataPath,
      spawnProcess: spawnWithProbe(true, () => {
        queueMicrotask(() => child.emit('error', new Error('spawn C:\\Users\\person\\x EACCES')))
        return child
      })
    })

    await expect(manager.start(6768)).resolves.toMatchObject({
      state: 'error',
      errorCode: 'launch_failed',
      errorMessage: 'cloudflared could not be started.'
    })
  })

  it.each([
    ['status_code="429 Too Many Requests"', 'rate_limited'],
    ['Error unmarshaling QuickTunnel response: error code: 1015', 'rate_limited'],
    ['failed to request quick Tunnel: dial tcp: lookup api: no such host', 'edge_unreachable'],
    ['panic: runtime error', 'exited']
  ])('classifies %j as %s', (output, code) => {
    expect(classifyTunnelOutput(output)).toBe(code)
  })

  it('passes only the variables cloudflared needs, under any letter case', () => {
    expect(
      tunnelProcessEnv({
        Path: 'C:\\bin',
        SystemRoot: 'C:\\Windows',
        https_proxy: 'http://proxy:8080',
        ANTHROPIC_API_KEY: 'secret',
        TUNNEL_TOKEN: 'secret',
        ORCA_USER_DATA_PATH: 'C:\\data',
        NODE_OPTIONS: '--require x',
        TMP: undefined
      })
    ).toEqual({
      Path: 'C:\\bin',
      SystemRoot: 'C:\\Windows',
      https_proxy: 'http://proxy:8080'
    })
  })

  it('gives every cloudflared run that reduced environment', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'secret')
    const environments: SpawnOptions['env'][] = []
    const respond = spawnWithProbe(true, () => {
      const child = new FakeChildProcess()
      queueMicrotask(() => child.stderr.write('https://quiet-star-gate.trycloudflare.com\n'))
      return child
    })
    const manager = new ArtoriaTunnelManager({
      userDataPath,
      spawnProcess: (command, args, options) => {
        environments.push(options.env)
        return respond(command, args, options)
      }
    })
    await manager.start(6768)
    await manager.stop()

    expect(environments).toHaveLength(2)
    for (const environment of environments) {
      expect(Object.keys(environment ?? {}).map((name) => name.toUpperCase())).toContain('PATH')
      expect(environment).not.toHaveProperty('ANTHROPIC_API_KEY')
    }
  })
})
