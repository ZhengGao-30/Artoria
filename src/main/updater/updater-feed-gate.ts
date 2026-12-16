import { app } from 'electron'
import { BRAND } from '../../shared/brand/brand-config'

/** The fork's own release feed; null until it publishes releases, which keeps every update fetch off. */
export function brandUpdateFeedUrl(): string | null {
  return BRAND.updateFeedUrl
}

/** Unpackaged builds and feedless forks behave alike: no update, nudge or release-list fetches. */
export function isUpdaterActive(): boolean {
  return app.isPackaged && brandUpdateFeedUrl() !== null
}

const UPSTREAM_UPDATE_FEED_URL = 'https://github.com/stablyai/orca/releases/latest/download'

/** Release pinning, release lists, nudges and the changelog all read upstream Orca's releases, so
 *  a fork's own feed skips them and lets electron-updater check that feed directly. */
export function isUpstreamReleaseFeed(): boolean {
  return brandUpdateFeedUrl() === UPSTREAM_UPDATE_FEED_URL
}
