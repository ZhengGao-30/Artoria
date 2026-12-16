import { useState } from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { LaunchAccountProvider } from '../../../../../../shared/agent-accounts/launch-account-selection'
import { SettingsSection } from '../../section-layout/SettingsSection'
import { AccountDispatchPanel, type AccountDispatchProviderRows } from './AccountDispatchPanel'

const SEEDED: AccountDispatchProviderRows[] = [
  {
    provider: 'claude',
    label: 'Claude',
    rows: [
      {
        id: 'c1',
        label: 'Work account',
        sessionUsed: 100,
        weeklyUsed: 62,
        inFlight: 0,
        limited: true,
        needsSignIn: false,
        preferred: false,
        next: false
      },
      {
        id: 'c2',
        label: 'Backup account',
        sessionUsed: 18,
        weeklyUsed: 30,
        inFlight: 1,
        limited: false,
        needsSignIn: false,
        preferred: false,
        next: true
      },
      {
        id: 'c3',
        label: 'Team seat',
        sessionUsed: 45,
        weeklyUsed: 88,
        inFlight: 2,
        limited: false,
        needsSignIn: false,
        preferred: true,
        next: false
      },
      {
        id: 'c4',
        label: 'Spare account',
        sessionUsed: null,
        weeklyUsed: null,
        inFlight: 0,
        limited: false,
        needsSignIn: false,
        preferred: false,
        next: false
      }
    ]
  },
  {
    provider: 'codex',
    label: 'Codex',
    rows: [
      {
        id: 'x1',
        label: 'Personal',
        sessionUsed: 5,
        weeklyUsed: 12,
        inFlight: 1,
        limited: false,
        needsSignIn: false,
        preferred: false,
        next: true
      },
      {
        id: 'x2',
        label: 'Edu account',
        sessionUsed: 70,
        weeklyUsed: 40,
        inFlight: 0,
        limited: false,
        needsSignIn: false,
        preferred: false,
        next: false
      }
    ]
  }
]

function DispatchFixture({ initialEnabled }: { initialEnabled: boolean }): React.JSX.Element {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [providers, setProviders] = useState(SEEDED)
  const prefer = (provider: LaunchAccountProvider, accountId: string | null): void =>
    setProviders((groups) =>
      groups.map((group) =>
        group.provider === provider
          ? {
              ...group,
              rows: group.rows.map((row) => ({ ...row, preferred: row.id === accountId }))
            }
          : group
      )
    )
  return (
    <div className="settings-view-shell bg-background p-8 text-foreground">
      <div className="mx-auto max-w-[720px]">
        <SettingsSection
          id="accounts"
          title="AI provider accounts"
          description="Seeded mock accounts."
          forceVisible
        >
          <AccountDispatchPanel
            enabled={enabled}
            onToggle={setEnabled}
            providers={providers}
            onPrefer={prefer}
          />
        </SettingsSection>
      </div>
    </div>
  )
}

export const dispatchOn720 = defineFixture({
  width: 720,
  render: () => <DispatchFixture initialEnabled={true} />
})

export const dispatchOff480 = defineFixture({
  width: 480,
  render: () => <DispatchFixture initialEnabled={false} />
})
