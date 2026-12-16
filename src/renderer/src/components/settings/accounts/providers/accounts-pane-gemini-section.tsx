import { useEffect, useRef, useState } from 'react'
import { Loader2, Lock, RefreshCw, Save, Trash2, X } from 'lucide-react'
import { translate } from '../../../../i18n/i18n'
import { useTranslate, type Translate } from '../../../../i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import type { ManagedDataAccountsState } from '../../../../../../shared/agent-accounts/managed-account-types'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { Label } from '../../../ui/label'
import { Switch } from '../../../ui/switch'
import { Button } from '../../../ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../../../ui/dialog'
import { useAppStore } from '../../../../store'
import { AgentIcon } from '../../../agent/icons/AgentIcon'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import { AccountCard, AccountCardPlaceholder, AccountCardTag } from '../account-card'
import { AccountRowActionButton, SavedAccountList } from '../provider-account-list'
import type { AccountsPaneSectionModel } from '../accounts-pane-types'

type DataSnapshot = { gemini?: ManagedDataAccountsState }
type GeminiQuotaEntry = {
  remainingPercent: number | null
  resetAt: string | null
  updatedAt: number
  error?: string
}

function GeminiManagedAccountsManager({
  owner
}: {
  owner: RuntimeClientTarget
}): React.JSX.Element {
  const t = useTranslate()
  const [state, setState] = useState<ManagedDataAccountsState | null>(null)
  const [quotaById, setQuotaById] = useState<Record<string, GeminiQuotaEntry>>({})
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [quotaBusy, setQuotaBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removeId, setRemoveId] = useState<string | null>(null)
  const addAbortRef = useRef<AbortController | null>(null)
  const environmentId = owner.kind === 'environment' ? owner.environmentId : null

  useEffect(
    () => () => {
      addAbortRef.current?.abort()
    },
    []
  )

  useEffect(() => {
    const controller = new AbortController()
    const requestTarget: RuntimeClientTarget = environmentId
      ? { kind: 'environment', environmentId }
      : { kind: 'local' }
    void callRuntimeRpc<DataSnapshot>(requestTarget, 'accounts.listData', undefined, {
      signal: controller.signal
    })
      .then((snapshot) => {
        if (!controller.signal.aborted) {
          const nextState = snapshot.gemini ?? { accounts: [], activeAccountId: null }
          setState(nextState)
          if (nextState.accounts.length > 0) {
            void callRuntimeRpc<Record<string, GeminiQuotaEntry>>(
              requestTarget,
              'accounts.getGeminiAccountsQuota',
              undefined,
              { signal: controller.signal }
            )
              .then((nextQuota) => {
                if (!controller.signal.aborted && nextQuota) {
                  setQuotaById(nextQuota)
                }
              })
              .catch(() => {})
          }
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : String(cause))
        }
      })
    return () => controller.abort()
  }, [environmentId])

  async function refreshQuota(): Promise<void> {
    setQuotaBusy(true)
    try {
      const nextQuota = await callRuntimeRpc<Record<string, GeminiAccountQuotaEntryCompat>>(
        owner,
        'accounts.getGeminiAccountsQuota'
      )
      setQuotaById(nextQuota)
    } catch {
      // Quota refresh is best-effort.
    } finally {
      setQuotaBusy(false)
    }
  }

  async function runAdd(): Promise<void> {
    const controller = new AbortController()
    addAbortRef.current = controller
    setAdding(true)
    setBusy(true)
    setError(null)
    try {
      const next = await callRuntimeRpc<ManagedDataAccountsState>(
        owner,
        'accounts.addGeminiAccount',
        undefined,
        { signal: controller.signal, abortableLocal: true }
      )
      setState(next)
      void refreshQuota()
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : String(cause))
      }
    } finally {
      if (addAbortRef.current === controller) {
        addAbortRef.current = null
      }
      setAdding(false)
      setBusy(false)
    }
  }

  async function runSaveCurrent(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const next = await callRuntimeRpc<ManagedDataAccountsState>(
        owner,
        'accounts.saveCurrentGeminiAccount'
      )
      setState(next)
      void refreshQuota()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  async function mutate(action: 'select' | 'remove', accountId: string | null): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const next = await callRuntimeRpc<ManagedDataAccountsState>(owner, `accounts.${action}Data`, {
        provider: 'gemini',
        accountId
      })
      setState(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-settings-row="" className="space-y-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <Label>{t('accounts.gemini.accountsTitle', 'Gemini CLI accounts')}</Label>
          <p className="text-xs text-muted-foreground">
            {t(
              'accounts.gemini.accountsDescription',
              'Each saved account gets an isolated GEMINI_CLI_HOME directory. Parallel Gemini tabs and workers automatically distribute across saved accounts.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => void runAdd()}
            className="gap-1.5"
          >
            {adding ? <Loader2 className="size-3 animate-spin" /> : <Lock className="size-3" />}
            {t('accounts.gemini.addPrivateWindow', 'Add account (Private window)')}
          </Button>
          {adding ? (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => addAbortRef.current?.abort()}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
              {t('accounts.hostSignIn.cancel', 'Cancel')}
            </Button>
          ) : null}
          <Button
            variant="ghost-muted"
            size="xs"
            disabled={busy}
            onClick={() => void runSaveCurrent()}
            className="gap-1.5"
          >
            <Save className="size-3" />
            {t('accounts.gemini.saveCurrent', 'Save current login')}
          </Button>
          {state && state.accounts.length > 0 ? (
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={quotaBusy}
              aria-label={t('accounts.gemini.refreshQuota', 'Refresh Gemini quota')}
              onClick={() => void refreshQuota()}
            >
              {quotaBusy ? (
                <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
              ) : (
                <RefreshCw className="size-3.5 text-muted-foreground" />
              )}
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      {state ? (
        <div className="space-y-2">
          <AccountCard
            title={t('accounts.managedData.system', 'System default')}
            active={state.activeAccountId === null}
            detail={
              <span className="truncate">
                {t('accounts.gemini.systemDefaultDetail', 'Uses ~/.gemini on this device.')}
              </span>
            }
            onSelect={() => void mutate('select', null)}
            selectDisabled={busy || state.activeAccountId === null}
          />
          <SavedAccountList
            accounts={state.accounts}
            resetKey={`gemini:${environmentId ?? 'local'}`}
            t={t}
            getSearchText={(account) =>
              [account.label, ...account.integrations].filter(Boolean).join(' ')
            }
            emptyState={
              <AccountCardPlaceholder>
                {t(
                  'accounts.gemini.emptySaved',
                  'No isolated Gemini CLI accounts saved yet. Add another Google account in a private window to run parallel Gemini sessions across accounts.'
                )}
              </AccountCardPlaceholder>
            }
            renderAccount={(account) => {
              const isActive = state.activeAccountId === account.id
              const quota = quotaById[account.id]
              const email = account.integrations[0]
              return (
                <AccountCard
                  key={account.id}
                  title={account.label}
                  active={isActive}
                  tags={
                    quota?.remainingPercent !== undefined && quota.remainingPercent !== null ? (
                      <AccountCardTag tone="runtime">
                        {t('accounts.gemini.quotaRemaining', '{{percent}}% left', {
                          percent: quota.remainingPercent
                        })}
                      </AccountCardTag>
                    ) : undefined
                  }
                  detail={
                    <span className="truncate">
                      {[
                        email && email !== account.label ? email : null,
                        quota?.error ? quota.error : null
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'GEMINI_CLI_HOME isolated'}
                    </span>
                  }
                  onSelect={() => void mutate('select', account.id)}
                  selectDisabled={busy || isActive}
                  actions={
                    <AccountRowActionButton
                      icon={<Trash2 className="size-3.5" />}
                      label={t('accounts.managedData.remove', 'Remove')}
                      disabled={busy}
                      destructive
                      onClick={(event) => {
                        event.stopPropagation()
                        setRemoveId(account.id)
                      }}
                    />
                  }
                />
              )
            }}
          />
        </div>
      ) : null}
      <Dialog
        open={removeId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveId(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('accounts.managedData.removeTitle', 'Remove managed account?')}
            </DialogTitle>
            <DialogDescription>
              {t(
                'accounts.managedData.removeDescription',
                'Stop agents using this profile first. Removal deletes its saved credentials and conversation data. Your system login stays unchanged.'
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveId(null)}>
              {t('accounts.managedData.cancel', 'Cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const id = removeId
                setRemoveId(null)
                if (id) {
                  void mutate('remove', id)
                }
              }}
            >
              {t('accounts.managedData.remove', 'Remove')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

type GeminiAccountQuotaEntryCompat = GeminiQuotaEntry

export function renderGeminiAccountsSection(
  model: AccountsPaneSectionModel,
  t: Translate = translate
): React.JSX.Element {
  const {
    accountOwner,
    localAccountRuntimeSentenceLabel,
    recordFeatureInteraction,
    settings,
    updateSettings
  } = model
  return (
    <div key="gemini" id="accounts-gemini" className="scroll-mt-6">
      <SettingsGroup
        title={
          <span className="flex items-center gap-2">
            <AgentIcon agent="gemini" size={16} variant="brand" />
            {t('accounts.gemini.sectionTitle', 'Gemini CLI')}
          </span>
        }
        description={t(
          'accounts.gemini.sectionDescription',
          'Manage multiple isolated Gemini CLI Google accounts and live OAuth quota tracking.'
        )}
      >
        <GeminiManagedAccountsManager owner={accountOwner} />
        <SearchableSetting
          title={t(
            'auto.components.settings.AccountsPane.0c7f915b01',
            'Use Gemini CLI credentials'
          )}
          description={t(
            'auto.components.settings.AccountsPane.d676c41fc6',
            'Extracts OAuth credentials from your local Gemini CLI installation to authenticate with Google. This uses credentials issued to the Gemini CLI app, not Orca. May break if Google updates the CLI. Use at your own risk.'
          )}
          keywords={[
            'gemini',
            'cli',
            'oauth',
            'credentials',
            'account',
            'rate limit',
            'status bar'
          ]}
          className="flex items-center justify-between gap-4 py-3"
        >
          <div className="space-y-0.5">
            <Label>
              {t(
                'auto.components.settings.AccountsPane.96f3649526',
                'Use Gemini CLI credentials (experimental)'
              )}
            </Label>
            <p className="text-xs text-muted-foreground">
              {t(
                'auto.components.settings.AccountsPane.c2aee76420',
                'Extracts OAuth credentials from your local Gemini CLI installation to authenticate with Google for {{value0}}. This uses credentials issued to the Gemini CLI app, not Orca. May break if Google updates the CLI. Use at your own risk.',
                { value0: localAccountRuntimeSentenceLabel }
              )}
            </p>
          </div>
          <Switch
            aria-label={t(
              'auto.components.settings.AccountsPane.96f3649526',
              'Use Gemini CLI credentials (experimental)'
            )}
            checked={settings.geminiCliOAuthEnabled}
            onCheckedChange={(checked) => {
              recordFeatureInteraction('usage-tracking')
              updateSettings({
                geminiCliOAuthEnabled: checked
              })
              // Usage polls only while its status bar item shows; older profiles saved a list without it.
              const ui = useAppStore.getState()
              if (checked && !ui.statusBarItems.includes('gemini')) {
                ui.toggleStatusBarItem('gemini')
              }
            }}
          />
        </SearchableSetting>
      </SettingsGroup>
    </div>
  )
}
