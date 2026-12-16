import type React from 'react'
import { ArtifactPublishButton } from './ArtifactPublishButton'
import { isUpstreamCloudEnabled } from '../../../../shared/brand/brand-config'

const SHOW_ARTIFACT_SHARING = isUpstreamCloudEnabled()

/** Artifact links publish to Orca's hosted share service, so the no-cloud fork shows no share button. */
export function ArtifactPublishEntry(
  props: React.ComponentProps<typeof ArtifactPublishButton>
): React.JSX.Element | null {
  return SHOW_ARTIFACT_SHARING ? <ArtifactPublishButton {...props} /> : null
}
