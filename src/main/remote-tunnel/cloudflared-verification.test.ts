import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtoriaTunnelManager, type ArtoriaTunnelManagerOptions } from './artoria-tunnel-manager'
import { CLOUDFLARED_VERSION, findCloudflaredRelease } from './cloudflared-release'
import { fakeRelease, FakeChildProcess, spawnWithProbe } from './testing/fake-cloudflared'

const RELEASE_BYTES = 'the pinned cloudflared'

describe('cloudflared verification', () => {
  let userDataPath: string
  let launched: string[]

  beforeEach(async () => {
    userDataPath = await mkdtemp(join(tmpdir(), 'artoria-cloudflared-'))
    launched = []
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await rm(userDataPath, { recursive: true, force: true })
  })

  function createManager(options: Partial<ArtoriaTunnelManagerOptions>): ArtoriaTunnelManager {
    return new ArtoriaTunnelManager({
      userDataPath,
      platform: 'linux',
      arch: 'x64',
      findRelease: () => fakeRelease(RELEASE_BYTES),
      downloadRetryDelaysMs: [],
      spawnProcess: spawnWithProbe(false, (command) => {
        launched.push(command)
        const child = new FakeChildProcess()
        queueMicrotask(() => child.stderr.write('https://verified-star-gate.trycloudflare.com\n'))
        return child
      }),
      ...options
    })
  }

  async function cacheBinary(content: string): Promise<string> {
    await mkdir(join(userDataPath, 'bin'), { recursive: true })
    const binaryPath = join(userDataPath, 'bin', 'cloudflared')
    await writeFile(binaryPath, content)
    return binaryPath
  }

  it('pins one release and a full SHA-256 for every supported platform', () => {
    const supported = [
      ['win32', 'x64'],
      ['linux', 'x64'],
      ['linux', 'arm64'],
      ['darwin', 'x64'],
      ['darwin', 'arm64']
    ] as const
    for (const [platform, arch] of supported) {
      const release = findCloudflaredRelease(platform, arch)
      expect(release?.url).toContain(`/releases/download/${CLOUDFLARED_VERSION}/`)
      expect(release?.downloadSha256).toMatch(/^[0-9a-f]{64}$/)
      expect(release?.binarySha256).toMatch(/^[0-9a-f]{64}$/)
      expect(release?.binarySha256 === release?.downloadSha256).toBe(platform !== 'darwin')
    }
    expect(findCloudflaredRelease('win32', 'arm64')).toBeNull()
  })

  it('does not run or keep a download whose bytes differ from the pinned release', async () => {
    const manager = createManager({ fetchFn: async () => new Response('something else entirely') })
    const status = await manager.start(6768)

    expect(status).toMatchObject({ state: 'error', errorCode: 'download_mismatch' })
    expect(launched).toEqual([])
    await expect(readdir(join(userDataPath, 'bin'))).resolves.toEqual([])
  })

  it('replaces a cached copy with the wrong bytes instead of running it', async () => {
    const binaryPath = await cacheBinary('an older or altered cloudflared')
    const fetchFn = vi.fn<typeof fetch>(async () => new Response(RELEASE_BYTES))
    const manager = createManager({ fetchFn })
    const status = await manager.start(6768)

    expect(status).toMatchObject({ state: 'running', binarySource: 'managed' })
    expect(fetchFn).toHaveBeenCalledOnce()
    expect(launched).toEqual([binaryPath])
    await expect(readFile(binaryPath, 'utf8')).resolves.toBe(RELEASE_BYTES)
    manager.dispose()
  })

  it('does not fall back to a wrong cached copy when the download fails', async () => {
    await cacheBinary('an older or altered cloudflared')
    const manager = createManager({
      fetchFn: async () => {
        throw new Error('getaddrinfo ENOTFOUND proxy.internal')
      }
    })
    const status = await manager.start(6768)

    expect(status).toMatchObject({ state: 'error', errorCode: 'download_failed' })
    expect(status.errorMessage).not.toContain('proxy.internal')
    expect(launched).toEqual([])
  })

  it('checks a cached copy again at every start', async () => {
    const binaryPath = await cacheBinary(RELEASE_BYTES)
    const fetchFn = vi.fn<typeof fetch>(async () => new Response('tampered too'))
    const manager = createManager({ fetchFn })
    await expect(manager.start(6768)).resolves.toMatchObject({ state: 'running' })
    await manager.stop()

    await writeFile(binaryPath, 'swapped while Artoria was open')
    await expect(manager.start(6768)).resolves.toMatchObject({ errorCode: 'download_mismatch' })
    expect(launched).toEqual([binaryPath])
  })

  it('does not install a macOS binary that differs from the pinned one', async () => {
    const manager = createManager({
      platform: 'darwin',
      arch: 'arm64',
      findRelease: () => fakeRelease('archive', { archive: 'tgz', binary: RELEASE_BYTES }),
      fetchFn: async () => new Response('archive'),
      spawnProcess: spawnWithProbe(false, (command, args) => {
        launched.push(command)
        const tar = new FakeChildProcess()
        void writeFile(join(args[3] ?? '', 'cloudflared'), 'another binary').then(() =>
          tar.finish(0)
        )
        return tar
      })
    })
    const status = await manager.start(6768)

    expect(status).toMatchObject({ state: 'error', errorCode: 'download_mismatch' })
    expect(launched).toEqual(['tar'])
    await expect(readdir(join(userDataPath, 'bin'))).resolves.toEqual([])
  })

  it('downloads nothing on a platform without a pinned release', async () => {
    const fetchFn = vi.fn<typeof fetch>()
    const manager = createManager({ findRelease: findCloudflaredRelease, arch: 'riscv64', fetchFn })
    const status = await manager.start(6768)

    expect(status).toMatchObject({ state: 'error', errorCode: 'unsupported_platform' })
    expect(fetchFn).not.toHaveBeenCalled()
    expect(launched).toEqual([])
  })

  it('starts again cleanly after a stop cancels the download', async () => {
    let answer: (response: Response) => void = () => {}
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      .mockImplementationOnce(async () => new Response(RELEASE_BYTES))
    const manager = createManager({ fetchFn })
    const first = manager.start(6768)
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalledOnce())
    await expect(manager.stop()).resolves.toMatchObject({ state: 'idle' })
    const second = manager.start(6768)
    answer(new Response(RELEASE_BYTES))

    await first
    await expect(second).resolves.toMatchObject({ state: 'running' })
    expect(launched).toHaveLength(1)
    manager.dispose()
  })
})
