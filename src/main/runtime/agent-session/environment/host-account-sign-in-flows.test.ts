import { describe, expect, it } from 'vitest'
import { HostAccountSignInFlows, hostAccountSignInRunsOn } from './host-account-sign-in-flows'

describe('HostAccountSignInFlows', () => {
  it('keeps an emoji whole when a long login failure is capped', async () => {
    const flows = new HostAccountSignInFlows(async () => {
      throw new Error(`${'a'.repeat(599)}😀tail`)
    }, 'linux')
    const started = flows.start('owner', 'claude')
    const status = await flows.wait('owner', started.flowId, started.revision)
    expect(status.phase).toBe('failed')
    expect(status.error).toBe(`${'a'.repeat(599)}…`)
  })

  it('allows host sign-in flows on Windows hosts', async () => {
    expect(hostAccountSignInRunsOn('win32')).toBe(true)
    const flows = new HostAccountSignInFlows(async (_provider, channel) => {
      await Promise.resolve()
      channel.onPrompt({ url: 'https://claude.com/cai/oauth/authorize', userCode: null, needsCode: true })
      const code = await channel.nextCode()
      expect(code).toBe('test-code')
      return {}
    }, 'win32')
    const started = flows.start('owner', 'claude')
    const waiting = await flows.wait('owner', started.flowId, started.revision)
    expect(waiting.phase).toBe('waiting')
    expect(waiting.prompt?.url).toBe('https://claude.com/cai/oauth/authorize')
    const verifying = flows.submitCode('owner', waiting.flowId, 'test-code')
    const done = await flows.wait('owner', waiting.flowId, verifying.revision)
    expect(done.phase).toBe('signedIn')
  })
})
