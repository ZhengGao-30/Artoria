import { terminalLaunchAccountHost } from '../../../../agent-launch/agent-launch-account-dispatch'
import { readLaunchDispatchState } from '../../../../providers/accounts/launch-account-dispatch'
import { defineMethod, notShared } from '../../core'

// Separate so hosts older than auto-dispatch answer method_not_found and Settings hides the counts.
export const ACCOUNT_LAUNCH_DISPATCH_METHOD = defineMethod({
  name: 'accounts.launchDispatchState',
  ...notShared('workspace'),
  params: null,
  handler: async (_, { runtime }) => readLaunchDispatchState(terminalLaunchAccountHost(runtime))
})
