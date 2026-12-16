import type * as BrandModule from './brand-config'

/** Upstream Orca's switches, for tests of the cloud, telemetry and updater paths the fork turns off. */
export function upstreamBrandModule(actual: typeof BrandModule): typeof BrandModule {
  const BRAND: BrandModule.BrandConfig = {
    ...actual.BRAND,
    updateFeedUrl: 'https://github.com/stablyai/orca/releases/latest/download',
    upstreamCloudEnabled: true,
    telemetryEnabled: true
  }
  return {
    ...actual,
    BRAND: { ...BRAND, displayName: BRAND.upstreamName },
    brandAppName: () => BRAND.upstreamName,
    brandUserDataDirName: () => 'orca',
    brandLinuxExecutableName: () => 'orca-ide',
    applyBrandName: (text: string) => text,
    applyBrandNameExcept: (text: string) => text,
    isUpstreamCloudEnabled: () => true
  }
}
