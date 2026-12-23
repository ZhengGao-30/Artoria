import './web-connect.css'
import { pairedRuntimeConnectionFromOffer } from '../../../../shared/remote-runtime/pairing/paired-runtime-connection'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Cable, Loader2, Lock, ShieldAlert, Trash2 } from 'lucide-react'
import { ArtoriaStarlightCrest } from '@/components/mobile/ArtoriaStarlightCrest'
import {
  clearStoredWebRuntimeEnvironment,
  createStoredWebRuntimeEnvironment,
  isMixedContentWebSocket,
  readStoredWebRuntimeEnvironment,
  saveStoredWebRuntimeEnvironment
} from './web-runtime-environment'
import { parseWebPairingInput } from './web-pairing'
import { WebRuntimeClient } from '../runtime/client/web-runtime-client'
import { useTranslate } from '@/i18n/use-translate'
import { readWebDeviceKeySupport } from '../runtime/security/web-device-key-support'
import { webSessionPairingGuidance } from './web-pairing-security-guidance'

type WebConnectProps = {
  initialPairingInput: string | null
  /** The link points at a different workbench than the saved one; wait for the user to connect. */
  confirmReplacingSavedServer?: boolean
  onConnected: () => void
}

export default function WebConnect({
  initialPairingInput,
  confirmReplacingSavedServer = false,
  onConnected
}: WebConnectProps): React.JSX.Element {
  const t = useTranslate()
  const existingEnvironment = readStoredWebRuntimeEnvironment()
  const [name, setName] = useState(
    (!confirmReplacingSavedServer && existingEnvironment?.name) || 'Artoria Workbench'
  )
  const [pairingCode, setPairingCode] = useState(initialPairingInput ?? '')
  const [error, setError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const parsedOffer = useMemo(() => parseWebPairingInput(pairingCode), [pairingCode])
  const autoConnectAttempted = useRef(false)
  const sessionGuidance = webSessionPairingGuidance(readWebDeviceKeySupport(), t)
  const replacedEnvironment = confirmReplacingSavedServer ? existingEnvironment : null

  const connect = async (): Promise<void> => {
    setError(null)
    if (!parsedOffer) {
      setError(
        t(
          'auto.web.WebConnect.invalidPairingInput',
          'Enter a valid Artoria pairing URL or pairing code.'
        )
      )
      return
    }
    if (isMixedContentWebSocket(parsedOffer.endpoint)) {
      setError(
        t(
          'auto.web.WebConnect.mixedContentWebSocket',
          'This HTTPS page cannot connect to a plain ws:// Artoria workbench. Open the web client over HTTP or pair with a wss:// endpoint.'
        )
      )
      return
    }
    setConnecting(true)
    const environment = createStoredWebRuntimeEnvironment({
      name,
      offer: parsedOffer,
      previousEnvironment: existingEnvironment
    })
    const client = new WebRuntimeClient(pairedRuntimeConnectionFromOffer(parsedOffer))
    try {
      const response = await client.call('status.get', undefined, { timeoutMs: 15_000 })
      if (!response.ok) {
        throw new Error(response.error.message)
      }
      saveStoredWebRuntimeEnvironment({
        ...environment,
        runtimeId: response._meta.runtimeId,
        lastUsedAt: Date.now()
      })
      onConnected()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      client.close()
      setConnecting(false)
    }
  }

  const autoConnect = useEffectEvent(() => void connect())
  useEffect(() => {
    if (
      autoConnectAttempted.current ||
      confirmReplacingSavedServer ||
      !initialPairingInput ||
      !parsedOffer
    ) {
      return
    }
    autoConnectAttempted.current = true
    autoConnect()
  }, [confirmReplacingSavedServer, initialPairingInput, parsedOffer])

  const clear = (): void => {
    clearStoredWebRuntimeEnvironment()
    setPairingCode('')
    setError(null)
  }

  return (
    <div className="art-web-connect-root">
      <div className="art-web-connect-card">
        <div className="art-web-connect-head">
          <ArtoriaStarlightCrest size={38} />
          <div className="art-web-connect-head-text">
            <div className="art-web-connect-title-row">
              <h1 className="art-web-connect-title">
                {t('auto.web.WebConnect.e3bcd082ac', 'Connect to Artoria')}
              </h1>
              <span className="art-web-connect-badge">
                <i className="art-web-connect-dot" aria-hidden />
                X25519 E2EE
              </span>
            </div>
            <p className="art-web-connect-subtitle">
              {t(
                'auto.web.WebConnect.3affe7de3a',
                'Paste a pairing URL or code from an Artoria desktop that this browser can reach.'
              )}
            </p>
          </div>
        </div>

        <div className="art-web-connect-field">
          <label htmlFor="web-runtime-name" className="art-web-connect-label">
            {t('auto.web.WebConnect.cb4d287238', 'Workbench name')}
          </label>
          <input
            id="web-runtime-name"
            className="art-web-connect-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="art-web-connect-field">
          <label htmlFor="web-runtime-pairing-code" className="art-web-connect-label">
            {t('auto.web.WebConnect.7a566540de', 'Pairing URL or code')}
          </label>
          <input
            id="web-runtime-pairing-code"
            className="art-web-connect-input is-mono"
            value={pairingCode}
            onChange={(event) => setPairingCode(event.target.value)}
            placeholder={t('auto.web.WebConnect.27393856e4', 'artoria://pair?code=...')}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        {replacedEnvironment ? (
          <div className="art-web-connect-notice is-gold">
            <ShieldAlert size={15} className="mt-0.5 shrink-0" aria-hidden />
            <p className="m-0 min-w-0 break-words">
              {t(
                'auto.web.WebConnect.replaceSavedServer',
                'This link connects to a different workbench than "{{name}}" ({{endpoint}}). Connect only if you trust the endpoint below.',
                {
                  name: replacedEnvironment.name,
                  endpoint: replacedEnvironment.endpoints[0]?.endpoint ?? ''
                }
              )}
            </p>
          </div>
        ) : null}

        {sessionGuidance ? <div className="art-web-connect-notice">{sessionGuidance}</div> : null}

        {parsedOffer ? (
          <div className="art-web-connect-notice">
            <Lock size={14} className="mt-0.5 shrink-0" aria-hidden />
            <div className="min-w-0">
              <span>{t('auto.web.WebConnect.4a4c017be1', 'Endpoint:')} </span>
              <span className="art-web-connect-endpoint">{parsedOffer.endpoint}</span>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="art-web-connect-notice is-error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="art-web-connect-actions">
          {replacedEnvironment ? (
            <button type="button" className="art-web-connect-btn" onClick={onConnected}>
              {t('auto.web.WebConnect.keepSavedServer', 'Keep saved workbench')}
            </button>
          ) : (
            <button type="button" className="art-web-connect-btn" onClick={clear}>
              <Trash2 size={15} aria-hidden />
              {t('auto.web.WebConnect.2cf9e5a294', 'Clear saved workbench')}
            </button>
          )}
          <button
            type="button"
            className="art-web-connect-btn is-cta"
            onClick={() => void connect()}
            disabled={connecting || !parsedOffer}
          >
            {connecting ? (
              <Loader2 size={15} className="animate-spin" aria-hidden />
            ) : (
              <Cable size={15} aria-hidden />
            )}
            {t('auto.web.WebConnect.b411ec0069', 'Connect to Artoria')}
          </button>
        </div>
      </div>
    </div>
  )
}
