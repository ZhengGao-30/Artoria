import { expect, it } from 'vitest'
import { WORKER_START_VIEW, type WorkerStartAgentReceipt } from './worker-start-agent-view'

const STARTED: WorkerStartAgentReceipt = {
  taskId: 'task_1',
  dispatchId: 'ctx_1',
  state: 'ready'
}

it('names the account a worker was put on, and none for one that follows the selection', () => {
  const onAccount = WORKER_START_VIEW.fields({
    ...STARTED,
    launch: { account: { accountId: 'account-2', reason: 'headroom' } }
  })
  expect(onAccount).toMatchObject({ account: 'account-2', accountReason: 'headroom' })
  expect(WORKER_START_VIEW.fields(STARTED).account).toBeUndefined()
})
