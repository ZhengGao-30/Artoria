import { brandAppName } from '../../../shared/brand/brand-config'
import type { Implementation } from '../generated/acp-protocol.generated'
import type { AcpLaunchSpec } from './acp-launch-contract'

const APP_NAME = brandAppName()
export const ORCA_ACP_CLIENT_INFO: Implementation = {
  name: APP_NAME.toLowerCase(),
  title: APP_NAME,
  version: '1'
}

/** The identity initialize sends to a spec's agent. */
export function acpClientInfo(
  spec: Pick<AcpLaunchSpec, 'clientInfo'>,
  fallback: Implementation = ORCA_ACP_CLIENT_INFO
): Implementation {
  return spec.clientInfo ?? fallback
}
