// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n, setRendererUiLanguage } from '@/i18n/i18n'
import { chineseIn, shownText } from '@/i18n/shown-text.fixture'
import MobilePage from './MobilePage'
import {
  grant,
  IDLE_TUNNEL,
  installRemotePageApi,
  openPage,
  remoteTab,
  RUNNING_TUNNEL,
  settle
} from './artoria-remote-page.fixture'
import { DesktopPairingNotificationCard } from './pairing/DesktopPairingNotificationToast'

vi.mock('@/store', () => ({
  useAppStore: (select: (state: unknown) => unknown) =>
    select({
      closeMobilePage: () => {},
      settings: { showMobileButton: true },
      updateSettings: async () => {}
    })
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }))

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

describe('the language of the remote page', () => {
  // German has no texts of its own for this page yet, so it shows the English ones.
  it.each(['en', 'de'] as const)('shows no Chinese in %s', async (language) => {
    await setRendererUiLanguage(language)
    for (const tunnel of [
      IDLE_TUNNEL,
      { ...IDLE_TUNNEL, state: 'downloading' as const, downloadProgressPercent: 40 },
      { ...IDLE_TUNNEL, state: 'starting' as const },
      RUNNING_TUNNEL
    ]) {
      const { grants } = installRemotePageApi({ tunnel })
      grants.push(grant('unused', null, 'Tablet'), {
        ...grant('older', 5000, 'Phone'),
        usesLegacyEncryption: true
      })
      const page = await openPage(<MobilePage />)
      for (const tab of [0, 1, 2] as const) {
        fireEvent.click(remoteTab(tab))
        await settle()
        expect(chineseIn(shownText(page.container))).toEqual([])
      }
      cleanup()
    }
  })

  it.each([
    ['zh', '一键启动 HTTPS 隧道', '断开并吊销'],
    ['zh-Hant', '一鍵啟動 HTTPS 隧道', '中斷連線並撤銷']
  ] as const)('keeps its own texts in %s', async (language, startTunnel, revoke) => {
    await setRendererUiLanguage(language)
    const { grants } = installRemotePageApi()
    grants.push(grant('phone', 5000, 'Phone'))
    await openPage(<MobilePage />)
    expect(screen.getByRole('button', { name: startTunnel })).toBeTruthy()
    expect(screen.getByRole('button', { name: revoke })).toBeTruthy()
  })
})

describe('the notice about a device that came through the public tunnel', () => {
  it.each([
    ['en', 'public-tunnel', 'connected through the public tunnel', /this computer/i],
    ['en', 'loopback-or-tunnel', 'cannot tell whether', /^this computer$/i],
    ['zh', 'public-tunnel', '已通过公网隧道连接', /本机/],
    ['zh', 'loopback-or-tunnel', '无法判断', /^本机$/],
    ['zh-Hant', 'public-tunnel', '已透過公網隧道連線', /電腦/],
    ['zh-Hant', 'loopback-or-tunnel', '無法判斷', /^此電腦$/]
  ] as const)('says so in %s for %s', async (language, source, text, localBadge) => {
    await setRendererUiLanguage(language)
    const { container } = await openPage(
      <DesktopPairingNotificationCard
        notification={{
          kind: 'device-paired',
          deviceId: 'visitor',
          deviceName: 'Visitor',
          scope: 'runtime',
          source,
          pairedAt: 1000
        }}
        onManage={() => {}}
        onRevoke={async () => true}
        onDismiss={() => {}}
      />
    )
    expect(container.textContent).toContain(text)
    expect(screen.queryByText(localBadge)).toBeNull()
  })
})
