import { describe, expect, it } from 'vitest'
import { getOrcaCloudAuthConfig, isOrcaCloudDevAuthEnabled } from './profile-cloud-auth-config'

const CLOUD_ENV = {
  ORCA_CLOUD_API_URL: 'https://login.onorca.dev',
  ORCA_CLOUD_CLIENT_ID: 'orca-desktop',
  ORCA_CLOUD_DEV_AUTH: '1',
  NODE_ENV: 'development'
}

describe('the fork never reaches Orca sign-in', () => {
  it('stays unconfigured in packaged and dev builds, whatever the env says', () => {
    for (const packaged of [true, false]) {
      expect(getOrcaCloudAuthConfig(CLOUD_ENV, packaged, false).configured).toBe(false)
      expect(isOrcaCloudDevAuthEnabled(CLOUD_ENV, packaged)).toBe(false)
    }
  })
})
