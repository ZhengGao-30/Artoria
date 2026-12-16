import { isUpstreamCloudEnabled } from '../../../../../shared/brand/brand-config'

/** Skill share links and installs-from-link go through Orca's hosted share service. */
export const SKILL_SHARING_AVAILABLE = isUpstreamCloudEnabled()
