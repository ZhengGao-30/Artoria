import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'
import { setMainHttpClient } from '../network/http-client'
import { ArtoriaTunnelManager, type ArtoriaTunnelManagerOptions } from './artoria-tunnel-manager'
import { fakeRelease, FakeChildProcess, spawnWithProbe } from './testing/fake-cloudflared'

const RELEASE_BYTES = 'the pinned cloudflared'

describe('starting cloudflared', () => {
  let userDataPath: string
  let launches: (readonly string[])[]

  beforeEach(async () => {
    userDataPath = await mkdtemp(join(tmpdir(), 'artoria-tunnel-launch-'))
    launches = []
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(async () => {
    setMainHttpClient(null)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    await rm(userDataPath, { recursive: true, force: true })
  })

  function createManager(
    onPath: boolean,
    options: Partial<ArtoriaTunnelManagerOptions> = {}
  ): ArtoriaTunnelManager {
    return new ArtoriaTunnelManager({
      userDataPath,
      platform: 'linux',
      arch: 'x64',
      findRelease: () => fakeRelease(RELEASE_BYTES),
      downloadRetryDelaysMs: [],
      spawnProcess: spawnWithProbe(onPath, (_command, args) => {
        launches.push(args)
        const child = new FakeChildProcess()
        queueMicrotask(() => child.stderr.write('https://own-config-gate.trycloudflare.com\n'))
        return child
      }),
      ...options
    })
  }

  describe('with its own config', () => {
    it.each([
      ['a cloudflared the person installed', true],
      ['the copy Artoria downloaded', false]
    ])('names its config file to %s', async (_case, onPath) => {
      const manager = createManager(onPath, { fetchFn: async () => new Response(RELEASE_BYTES) })
      await expect(manager.start(6768)).resolves.toMatchObject({ state: 'running' })
      manager.dispose()

      const configPath = join(userDataPath, 'artoria-tunnel.yml')
      expect(launches).toEqual([
        ['tunnel', '--config', configPath, '--url', 'http://127.0.0.1:6768', '--no-autoupdate']
      ])
      // cloudflared follows `ingress` or `tunnel` in this file instead of `--url`.
      expect(parse(await readFile(configPath, 'utf8'))).toEqual({ 'no-autoupdate': true })
    })

    it('writes that file again at every start', async () => {
      const configPath = join(userDataPath, 'artoria-tunnel.yml')
      await writeFile(configPath, 'ingress:\n  - service: http://127.0.0.1:9000\n')
      const manager = createManager(true)
      await manager.start(6768)
      manager.dispose()

      expect(await readFile(configPath, 'utf8')).not.toContain('ingress')
    })

    it('starts nothing when the file cannot be written', async () => {
      const occupied = join(userDataPath, 'occupied')
      await writeFile(occupied, '')
      const manager = createManager(true, { userDataPath: occupied })

      await expect(manager.start(6768)).resolves.toMatchObject({
        state: 'error',
        errorCode: 'launch_failed'
      })
      expect(launches).toEqual([])
    })
  })

  describe('downloaded without another fetch', () => {
    function useMainClient(body: string): string[] {
      const requests: string[] = []
      setMainHttpClient({
        fetch: async (url) => {
          requests.push(url)
          return new Response(body)
        },
        proxySession: () => null
      })
      vi.stubGlobal('fetch', () => Promise.reject(new Error('this fetch ignores the proxy')))
      return requests
    }

    it('goes through the client that follows the proxy settings', async () => {
      const manager = createManager(false)
      // The desktop installs its client after the manager may already exist.
      const requests = useMainClient(RELEASE_BYTES)

      await expect(manager.start(6768)).resolves.toMatchObject({
        state: 'running',
        binarySource: 'managed'
      })
      manager.dispose()
      expect(requests).toEqual([fakeRelease(RELEASE_BYTES).url])
    })

    it('still refuses a file that is not the pinned one', async () => {
      useMainClient('something else from the proxy')

      await expect(createManager(false).start(6768)).resolves.toMatchObject({
        state: 'error',
        errorCode: 'download_mismatch'
      })
      expect(launches).toEqual([])
    })
  })
})
