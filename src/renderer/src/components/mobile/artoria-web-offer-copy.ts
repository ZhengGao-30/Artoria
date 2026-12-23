import type { Translate } from '@/i18n/use-translate'
import type { ArtoriaOfferFailure } from './use-artoria-web-offer'

function failureReasonText(reason: string | null, t: Translate): string {
  switch (reason) {
    case 'web_client_unavailable':
      return t(
        'artoria.remote.linkError.noWebClient',
        'This copy of Artoria has no web client, so no link was created.'
      )
    case 'tunnel_not_running':
      return t(
        'artoria.remote.linkError.tunnelNotRunning',
        'The public tunnel is not running, so no link was created.'
      )
    case 'network_exposure_failed':
      return t(
        'artoria.remote.linkError.portNotOpened',
        'Artoria could not open the port to your network, so no link was created.'
      )
    case 'invalid_advertised_endpoint':
      return t(
        'artoria.remote.linkError.invalidAddress',
        'This address can’t be used for a link. Check it, then try again.'
      )
    case 'device_registry_unavailable':
      return t(
        'artoria.remote.linkError.notSaved',
        'Artoria could not save the link on this computer. Check that its data folder is writable.'
      )
    default:
      return t(
        'artoria.remote.linkError.failed',
        'The link could not be created. Check the address or the tunnel, then try again.'
      )
  }
}

export function artoriaOfferFailureText(failure: ArtoriaOfferFailure, t: Translate): string {
  const reason = failureReasonText(failure.reason, t)
  return failure.replacing
    ? t(
        'artoria.remote.linkError.refreshFailed',
        '{{reason}} The link was not refreshed, and the earlier one may still work.',
        { reason }
      )
    : reason
}
