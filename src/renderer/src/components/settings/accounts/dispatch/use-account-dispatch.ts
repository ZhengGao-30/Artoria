import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import type { LaunchAccountProvider } from '../../../../../../shared/agent-accounts/launch-account-selection'
import type { ManagedDataAccountsState } from '../../../../../../shared/agent-accounts/managed-account-types'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { getObservedAccountUsage } from '../../../../../../shared/agent-usage/rate-limits/account-usage-observations'
import type { AccountDispatchPreferred } from '../../../../../../shared/settings/account-dispatch-settings'
import { readHostOwnedSetting } from '../../../../../../shared/settings/host-owned-settings'
import { useServerSettingValue, type HostSettingsReply } from '../../host-scope/use-host-setting'
import type { AccountsPaneSectionModel } from '../accounts-pane-types'
import type { AccountDispatchProviderRows, AccountDispatchRow } from './AccountDispatchPanel'

type DispatchState = {
  autoDispatch: boolean
  inFlight: Record<LaunchAccountProvider, Record<string, number>>
  next: Record<LaunchAccountProvider, string | null>
}

type GeminiQuotaMap = Record<string, { remainingPercent: number | null; updatedAt: number }>

type HostDispatchSetting = { enabled: boolean; preferred: AccountDispatchPreferred }

const POLL_MS = 5_000
const EMPTY_PREFERRED: AccountDispatchPreferred = {}

const readSetting = (settings: HostSettingsReply): HostDispatchSetting | undefined => {
  const enabled = readHostOwnedSetting(settings, 'accountAutoDispatch')
  return enabled === undefined
    ? undefined
    : {
        enabled,
        preferred: readHostOwnedSetting(settings, 'accountDispatchPreferred') ?? EMPTY_PREFERRED
      }
}

function isDispatchState(value: unknown): value is DispatchState {
  if (!value || typeof value !== 'object') {
    return false
  }
  const inFlight: unknown = Reflect.get(value, 'inFlight')
  const next: unknown = Reflect.get(value, 'next')
  return Boolean(inFlight && typeof inFlight === 'object' && next && typeof next === 'object')
}

/** Polls the owner host's running launches per account; null on hosts without auto-dispatch. */
function useDispatchState(model: AccountsPaneSectionModel): {
  state: DispatchState | null
  geminiState: ManagedDataAccountsState | null
  geminiQuota: GeminiQuotaMap
} {
  const [state, setState] = useState<DispatchState | null>(null)
  const [geminiState, setGeminiState] = useState<ManagedDataAccountsState | null>(null)
  const [geminiQuota, setGeminiQuota] = useState<GeminiQuotaMap>({})
  const environmentId = model.accountOwner.kind === 'environment' ? model.accountOwner.environmentId : null
  useEffect(() => {
    let live = true
    const requestTarget: RuntimeClientTarget = environmentId
      ? { kind: 'environment', environmentId }
      : { kind: 'local' }
    const read = (): void => {
      void callRuntimeRpc<DispatchState>(requestTarget, 'accounts.launchDispatchState')
        .then((reply) => live && setState(isDispatchState(reply) ? reply : null))
        .catch(() => live && setState(null))
      void callRuntimeRpc<{ gemini?: ManagedDataAccountsState }>(requestTarget, 'accounts.listData')
        .then((snapshot) => {
          if (live) {
            setGeminiState(snapshot.gemini ?? null)
          }
        })
        .catch(() => {})
    }
    read()
    const timer = setInterval(read, POLL_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [environmentId])

  const geminiAccountIdsKey = (geminiState?.accounts ?? []).map((account) => account.id).join(',')
  useEffect(() => {
    if (!geminiAccountIdsKey) {
      return
    }
    let live = true
    const requestTarget: RuntimeClientTarget = environmentId
      ? { kind: 'environment', environmentId }
      : { kind: 'local' }
    void callRuntimeRpc<GeminiQuotaMap>(requestTarget, 'accounts.getGeminiAccountsQuota')
      .then((quota) => {
        if (live && quota) {
          setGeminiQuota(quota)
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [environmentId, geminiAccountIdsKey])

  return { state, geminiState, geminiQuota }
}

function providerRows(
  model: AccountsPaneSectionModel,
  provider: LaunchAccountProvider,
  state: DispatchState | null,
  preferred: AccountDispatchPreferred,
  geminiState: ManagedDataAccountsState | null,
  geminiQuota: GeminiQuotaMap
): AccountDispatchRow[] {
  if (provider === 'gemini') {
    return (geminiState?.accounts ?? []).map((account) => {
      const q = geminiQuota[account.id]
      const sessionUsed =
        q?.remainingPercent !== undefined && q.remainingPercent !== null
          ? Math.max(0, Math.min(100, Math.round(100 - q.remainingPercent)))
          : null
      return {
        id: account.id,
        label: account.label,
        sessionUsed,
        weeklyUsed: null,
        inFlight: state ? (state.inFlight.gemini?.[account.id] ?? 0) : null,
        limited: sessionUsed !== null && sessionUsed >= 100,
        needsSignIn: false,
        preferred: preferred.gemini === account.id,
        next: state?.autoDispatch === true && state.next.gemini === account.id
      }
    })
  }
  const accounts =
    provider === 'claude'
      ? model.claudeAccounts.accounts.filter((account) => account.managedAuthRuntime !== 'wsl')
      : model.codexAccounts.accounts.filter((account) => account.managedHomeRuntime !== 'wsl')
  const usage = provider === 'claude' ? model.claudeAccountUsage : model.codexAccountUsage
  const now = Date.now()
  return accounts.map((account) => {
    const reading = getObservedAccountUsage(usage, {
      accountId: account.id,
      runtime: 'host',
      wslDistro: null
    })
    const ok = reading?.status === 'ok' ? reading : null
    const spent = [ok?.session, ok?.weekly].some(
      (window) =>
        window && window.usedPercent >= 100 && (window.resetsAt === null || window.resetsAt > now)
    )
    return {
      id: account.id,
      label: account.displayName ?? account.email,
      sessionUsed: ok?.session?.usedPercent ?? null,
      weeklyUsed: ok?.weekly?.usedPercent ?? null,
      inFlight: state ? (state.inFlight[provider]?.[account.id] ?? 0) : null,
      limited: spent,
      needsSignIn: 'needsSignIn' in account && account.needsSignIn === true,
      preferred: preferred[provider] === account.id,
      next: state?.autoDispatch === true && state.next[provider] === account.id
    }
  })
}

export function useAccountDispatch(
  model: AccountsPaneSectionModel,
  environmentId: string | null
): {
  enabled: boolean
  providers: AccountDispatchProviderRows[]
  toggle: (on: boolean) => Promise<void>
  prefer: (provider: LaunchAccountProvider, accountId: string | null) => void
} | null {
  const t = useTranslate()
  const failed = t('accounts.dispatch.saveFailed', 'Could not save launch dispatch')
  const { setting, update } = useServerSettingValue({
    environmentId,
    read: readSetting,
    updateFailedMessage: failed
  })
  const { state, geminiState, geminiQuota } = useDispatchState(model)
  // A host that doesn't answer the dispatch state predates auto-dispatch: nothing here applies to it.
  if (!state || (environmentId && setting.state !== 'ready')) {
    return null
  }
  const remote = environmentId && setting.state === 'ready' ? setting.value : null
  const enabled = remote ? remote.enabled : model.settings.accountAutoDispatch !== false
  const preferred = remote
    ? remote.preferred
    : (model.settings.accountDispatchPreferred ?? EMPTY_PREFERRED)
  const save = async (patch: Partial<HostDispatchSetting>): Promise<void> => {
    const updates = {
      ...(patch.enabled !== undefined ? { accountAutoDispatch: patch.enabled } : {}),
      ...(patch.preferred ? { accountDispatchPreferred: patch.preferred } : {})
    }
    try {
      await (remote
        ? update(updates, { ...remote, ...patch })
        : model.updateSettingsOrThrow(updates))
    } catch {
      toast.error(failed)
    }
  }
  const providers: AccountDispatchProviderRows[] = [
    { provider: 'gemini' as const, label: t('accounts.dispatch.gemini', 'Gemini') },
    { provider: 'claude' as const, label: t('accounts.dispatch.claude', 'Claude') },
    { provider: 'codex' as const, label: t('accounts.dispatch.codex', 'Codex') }
  ]
    .map((entry) => ({
      ...entry,
      rows: providerRows(model, entry.provider, state, preferred, geminiState, geminiQuota)
    }))
    .filter((entry) => entry.rows.length > 0)
  return {
    enabled,
    providers,
    toggle: (on) => save({ enabled: on }),
    prefer: (provider, accountId) => {
      const next: AccountDispatchPreferred = { ...preferred }
      if (accountId) {
        next[provider] = accountId
      } else {
        delete next[provider]
      }
      void save({ preferred: next })
    }
  }
}
