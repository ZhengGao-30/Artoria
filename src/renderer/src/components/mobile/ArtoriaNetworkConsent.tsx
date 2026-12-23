import type React from 'react'
import { Link2, Loader2, ShieldAlert } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'

type ArtoriaNetworkConsentProps = {
  /** Where the link would point; empty until an address is chosen. */
  address: string
  linkShown: boolean
  loading: boolean
  onCreateLink: () => void
}

/** The only place that may open the port to the network, with what that means right beside it. */
export function ArtoriaNetworkConsent({
  address,
  linkShown,
  loading,
  onCreateLink
}: ArtoriaNetworkConsentProps): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="art-remote-mode-strip-main" data-testid="artoria-network-consent">
      <div className="art-remote-instruction-badge" style={{ flex: '1 1 260px' }}>
        <ShieldAlert size={14} style={{ flex: 'none', marginTop: 2 }} aria-hidden />
        <span>
          {t(
            'artoria.remote.networkConsent.port',
            'This opens Artoria’s port on all network interfaces of this computer, not only the address you chose, until you quit Artoria. If a device pairs this way, the port also opens each time Artoria starts, until you have revoked every device in the list below that paired this way.'
          )}{' '}
          <b>
            {t(
              'artoria.remote.networkConsent.control',
              'Anyone who has the link gets full control of this computer.'
            )}
          </b>
        </span>
      </div>
      {linkShown ? null : (
        <button
          type="button"
          className="art-remote-btn is-cta"
          disabled={!address || loading}
          onClick={onCreateLink}
        >
          {loading ? (
            <Loader2 size={14} className="animate-spin" aria-hidden />
          ) : (
            <Link2 size={14} aria-hidden />
          )}
          {t('artoria.remote.networkConsent.button', 'Open the port and create a link')}
        </button>
      )}
    </div>
  )
}
