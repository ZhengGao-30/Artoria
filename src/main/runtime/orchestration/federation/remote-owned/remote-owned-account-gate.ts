import type { OrcaRuntimeService } from '../../../orca-runtime'
import { AGENT_LAUNCH_ACCOUNT_RUNTIME_CAPABILITY } from '../../../../../shared/agent-launch/contracts/agent-launch-runtime-capability'
import { OrchestrationError } from '../../orchestration-error'
import type { OrchestrationWorkerServer } from '../environment-transport'
import { serverSupports } from './remote-owned-start'

/** `--account` for a worker --on a server that would drop it must fail instead of running elsewhere. */
export async function refuseAccountServerWouldDrop(
  runtime: OrcaRuntimeService,
  server: OrchestrationWorkerServer,
  account: unknown,
  serverOwnsWorkers: boolean
): Promise<void> {
  if (typeof account !== 'string' || !account.trim()) {
    return
  }
  if (
    serverOwnsWorkers &&
    (await serverSupports(runtime, server, AGENT_LAUNCH_ACCOUNT_RUNTIME_CAPABILITY))
  ) {
    return
  }
  throw new OrchestrationError(
    'incompatible_runtime',
    `${server.name} cannot pick a worker account. Update Orca there, or omit --account. No effects were applied.`,
    { effectsApplied: false }
  )
}
