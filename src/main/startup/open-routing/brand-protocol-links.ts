import type { App, Event } from 'electron'
import { BRAND } from '../../../shared/brand/brand-config'

const INTERNAL_SCHEME = 'orca:'
const BRAND_SCHEME = `${BRAND.protocolScheme.toLowerCase()}:`

/** The OS hands the fork `<brand>://…` links; every parser downstream reads the internal `orca://` form. */
export function toInternalDeepLink(value: string): string {
  if (BRAND_SCHEME === INTERNAL_SCHEME || !value.toLowerCase().startsWith(BRAND_SCHEME)) {
    return value
  }
  return `${INTERNAL_SCHEME}${value.slice(BRAND_SCHEME.length)}`
}

export function toInternalDeepLinkArgv(argv: readonly string[]): string[] {
  return argv.map(toInternalDeepLink)
}

/** macOS `open-url`, handed on in the internal form. */
export function onInternalOpenUrl(
  app: Pick<App, 'on'>,
  listener: (event: Event, url: string) => void
): void {
  app.on('open-url', (event, url) => listener(event, toInternalDeepLink(url)))
}
