import { describe, expect, it, vi } from 'vitest'
import { findPrivateBrowserCommand, openUrlInPrivateBrowser } from './open-private-browser'

describe('open-private-browser', () => {
  it('picks Edge --inprivate on Windows when msedge.exe exists', () => {
    const command = findPrivateBrowserCommand(
      'https://claude.ai/oauth',
      'win32',
      (candidate) => candidate.toLowerCase().endsWith('msedge.exe'),
      { 'ProgramFiles(x86)': 'C:\\Program Files (x86)' }
    )
    expect(command).toEqual({
      command: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      args: ['--inprivate', 'https://claude.ai/oauth']
    })
  })

  it('picks Chrome --incognito on Windows when Edge is absent', () => {
    const command = findPrivateBrowserCommand(
      'https://auth.openai.com/device',
      'win32',
      (candidate) => candidate.toLowerCase().endsWith('chrome.exe'),
      { ProgramFiles: 'C:\\Program Files' }
    )
    expect(command).toEqual({
      command: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      args: ['--incognito', 'https://auth.openai.com/device']
    })
  })

  it('rejects non-http(s) URLs', async () => {
    const spawnFn = vi.fn()
    const openExternal = vi.fn()
    expect(
      await openUrlInPrivateBrowser('file:///C:/Windows/System32/calc.exe', {
        spawnFn: spawnFn as never,
        openExternal
      })
    ).toBe('invalid')
    expect(spawnFn).not.toHaveBeenCalled()
    expect(openExternal).not.toHaveBeenCalled()
  })

  it('falls back to openExternal when no private browser executable is found', async () => {
    const openExternal = vi.fn(async () => undefined)
    expect(
      await openUrlInPrivateBrowser('https://claude.com/cai/oauth/authorize', {
        platform: 'win32',
        pathExists: () => false,
        openExternal
      })
    ).toBe('external')
    expect(openExternal).toHaveBeenCalledWith('https://claude.com/cai/oauth/authorize')
  })

  it('spawns detached private browser when available', async () => {
    const unref = vi.fn()
    const on = vi.fn()
    const spawnFn = vi.fn(() => ({ unref, on }))
    const openExternal = vi.fn(async () => undefined)
    expect(
      await openUrlInPrivateBrowser('https://claude.com/cai/oauth/authorize', {
        platform: 'win32',
        pathExists: (p) => p.toLowerCase().endsWith('msedge.exe'),
        env: { ProgramFiles: 'C:\\Program Files' },
        spawnFn: spawnFn as never,
        openExternal
      })
    ).toBe('private')
    expect(spawnFn).toHaveBeenCalledWith(
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ['--inprivate', 'https://claude.com/cai/oauth/authorize'],
      expect.objectContaining({ detached: true, stdio: 'ignore' })
    )
    expect(unref).toHaveBeenCalled()
    expect(openExternal).not.toHaveBeenCalled()
  })
})
