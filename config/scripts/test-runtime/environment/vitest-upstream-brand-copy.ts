import { vi } from 'vitest'
import type * as BrandModule from '../../../../src/shared/brand/brand-config'

// Unit tests assert upstream copy and Linux names; the fork's renames are checked in the running app and packages.
vi.mock('../../../../src/shared/brand/brand-config', async (importOriginal) => {
  const actual = await importOriginal<typeof BrandModule>()
  return {
    ...actual,
    BRAND: { ...actual.BRAND, displayName: actual.BRAND.upstreamName },
    brandAppName: () => actual.BRAND.upstreamName,
    brandUserDataDirName: () => 'orca',
    brandLinuxExecutableName: () => 'orca-ide',
    applyBrandName: (text: string) => text,
    applyBrandNameExcept: (text: string) => text
  }
})
