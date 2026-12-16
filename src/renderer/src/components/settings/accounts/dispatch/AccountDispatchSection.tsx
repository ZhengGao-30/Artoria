import type { AccountsPaneSectionModel } from '../accounts-pane-types'
import { AccountDispatchPanel } from './AccountDispatchPanel'
import { useAccountDispatch } from './use-account-dispatch'

/** Auto-dispatch toggle plus each saved account's quota, running launches and preference. */
export function AccountDispatchSection({
  model,
  environmentId
}: {
  model: AccountsPaneSectionModel
  environmentId: string | null
}): React.JSX.Element | null {
  const dispatch = useAccountDispatch(model, environmentId)
  if (!dispatch || dispatch.providers.length === 0) {
    return null
  }
  return (
    <AccountDispatchPanel
      enabled={dispatch.enabled}
      onToggle={dispatch.toggle}
      providers={dispatch.providers}
      onPrefer={dispatch.prefer}
    />
  )
}
