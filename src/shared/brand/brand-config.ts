import brand from './brand.json'

export type BrandConfig = {
  /** Packaged app name: macOS bundle name, Windows install folder and packaged userData folder. */
  productName: string
  /** Name shown in UI copy; i18n rewrites the upstream name to this. */
  displayName: string
  /** The fork's upstream product name, rewritten out of UI strings. */
  upstreamName: string
  appId: string
  /** OS-registered link scheme; incoming links are rewritten to the internal `orca://` form. */
  protocolScheme: string
  /** A fork's Linux package and executable name; the in-app CLI still installs as `orca` (plan in docs/readme/brand-and-de-cloud.md). */
  cliCommandName: string
  /** Planned home-dir state folder; state still lives in `~/.orca` (same plan). */
  homeDirName: string
  websiteUrl: string | null
  docsUrl: string | null
  repositoryUrl: string | null
  /** Generic electron-updater feed; null disables update checks, nudges and changelog fetches. */
  updateFeedUrl: string | null
  /** Orca account sign-in, relay, push gateway, connector cloud, artifact and skill sharing. */
  upstreamCloudEnabled: boolean
  telemetryEnabled: boolean
}

export const BRAND: BrandConfig = brand

export function isUpstreamCloudEnabled(): boolean {
  return BRAND.upstreamCloudEnabled
}

/** Packaged userData folder name: upstream's is its package name, a fork's its productName. */
export function brandUserDataDirName(): string {
  return BRAND.productName === BRAND.upstreamName ? 'orca' : BRAND.productName
}

/** Linux executable, `.desktop`/icon name and deb/rpm package; must match `linuxAppName` in electron-builder.config.cjs. */
export function brandLinuxExecutableName(): string {
  return BRAND.productName === BRAND.upstreamName ? 'orca-ide' : BRAND.cliCommandName
}

export function brandAppName(): string {
  return BRAND.displayName
}

export function brandWindowsExecutableName(): string {
  return BRAND.productName === BRAND.upstreamName ? 'Orca' : BRAND.productName
}

export function brandWindowsExecutableFilename(): string {
  return `${brandWindowsExecutableName()}.exe`
}

export function brandWindowsUninstallerFilename(): string {
  return `Uninstall ${brandWindowsExecutableName()}.exe`
}

const UPSTREAM_NAME_PATTERN = new RegExp(`\\b${BRAND.upstreamName}\\b`, 'g')

/** Rewrites the upstream product name in UI copy; lowercase CLI/path tokens like `orca` stay. */
export function applyBrandName(text: string): string {
  if (BRAND.displayName === BRAND.upstreamName || !text.includes(BRAND.upstreamName)) {
    return text
  }
  return text.replace(UPSTREAM_NAME_PATTERN, BRAND.displayName)
}

/** Like applyBrandName, but leaves `values` (interpolated user data such as a project named
 *  "Orca") exactly as they are. */
export function applyBrandNameExcept(text: string, values: readonly string[]): string {
  const kept = values.filter((value) => value.includes(BRAND.upstreamName))
  if (kept.length === 0) {
    return applyBrandName(text)
  }
  let result = ''
  let rest = text
  while (rest) {
    const hits = kept
      .map((value) => ({ value, at: rest.indexOf(value) }))
      .filter((hit) => hit.at >= 0)
      .sort((a, b) => a.at - b.at || b.value.length - a.value.length)
    const hit = hits[0]
    if (!hit) {
      return result + applyBrandName(rest)
    }
    result += applyBrandName(rest.slice(0, hit.at)) + hit.value
    rest = rest.slice(hit.at + hit.value.length)
  }
  return result
}
