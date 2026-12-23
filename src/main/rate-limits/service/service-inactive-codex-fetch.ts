import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { NetworkProxySettings } from '../../../shared/network/network-proxy'
import type { InactiveCodexAccountInfo, InactiveCodexHome } from './service-types'

/** An account whose home cannot be resolved is skipped, so the later ones are still read. */
export async function resolveInactiveCodexHome(
  account: InactiveCodexAccountInfo
): Promise<InactiveCodexHome> {
  try {
    return await account.resolveHome()
  } catch {
    return { kind: 'skip' }
  }
}

export async function fetchCodexUsageForHome(
  account: InactiveCodexAccountInfo,
  home: Extract<InactiveCodexHome, { kind: 'ready' }>,
  signal: AbortSignal,
  networkProxySettings: () => NetworkProxySettings | undefined,
  backendUsageOnly = false
): Promise<ProviderRateLimits | null> {
  const { fetchCodexRateLimits } = await import('../providers/codex/codex-fetcher')
  if (signal.aborted) {
    return null
  }
  return fetchCodexRateLimits({
    codexHomePath: home.managedHomePath,
    readingAccount: account.readingAccount,
    ...(backendUsageOnly ? { backendUsageOnly: true } : {}),
    networkProxySettings: networkProxySettings(),
    signal
  })
}
