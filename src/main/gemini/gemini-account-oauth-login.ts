import { createHash, randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { getMainHttpClient } from '../network/http-client'
import { openUrlInPrivateBrowser } from '../providers/shell-launch/windows/open-private-browser'
import { extractOAuthClientCredentials } from '../rate-limits/providers/gemini/gemini-cli-oauth-extractor'

export type GeminiOAuthTokens = {
  access_token: string
  refresh_token: string
  expiry_date: number
  token_type?: string
  scope?: string
}

export type GeminiAccountSignInResult = {
  tokens: GeminiOAuthTokens
  email: string
}

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
const GOOGLE_USERINFO_ENDPOINT = 'https://oauth2.googleapis.com/v2/userinfo'
const GEMINI_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile'
].join(' ')
const LOGIN_TIMEOUT_MS = 180_000

function toCodeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url')
}

function sendHtml(res: ServerResponse, statusCode: number, title: string, message: string): void {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}main{max-width:440px;padding:28px;border-radius:16px;background:#1e293b;border:1px solid rgba(148,163,184,.25);text-align:center}h1{font-size:18px;margin:0 0 10px}p{font-size:14px;color:#94a3b8;margin:0}</style></head><body><main><h1>${title}</h1><p>${message}</p></main></body></html>`
  res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(html)
}

/**
 * Runs an isolated Google OAuth PKCE flow in a private browser window to sign in a new
 * Gemini CLI account without touching the default `~/.gemini` directory or existing browser cookies.
 */
export async function signInNewGeminiAccount(
  signal?: AbortSignal
): Promise<GeminiAccountSignInResult> {
  if (signal?.aborted) {
    throw new Error('Gemini sign-in was cancelled.')
  }
  const clientCreds = await extractOAuthClientCredentials()
  if (!clientCreds) {
    throw new Error(
      'Gemini CLI was not found on this host. Install @google/gemini-cli and try again.'
    )
  }

  const state = randomBytes(24).toString('hex')
  const codeVerifier = randomBytes(48).toString('base64url')
  const codeChallenge = toCodeChallenge(codeVerifier)

  let callbackResolve: ((url: URL) => void) | null = null
  let callbackReject: ((err: Error) => void) | null = null
  const callbackPromise = new Promise<URL>((resolve, reject) => {
    callbackResolve = resolve
    callbackReject = reject
  })

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const requestUrl = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (requestUrl.pathname !== '/oauth2callback') {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const errParam = requestUrl.searchParams.get('error')
    if (errParam) {
      sendHtml(res, 400, 'Gemini Sign-In Cancelled', `Google returned: ${errParam}`)
      callbackReject?.(new Error(`Gemini sign-in failed: ${errParam}`))
      return
    }
    if (requestUrl.searchParams.get('state') !== state || !requestUrl.searchParams.get('code')) {
      sendHtml(res, 400, 'Invalid Callback', 'Missing state or authorization code.')
      return
    }
    sendHtml(
      res,
      200,
      'Signed in to Artoria',
      'Gemini account authorization completed. You can close this private browser window.'
    )
    callbackResolve?.(requestUrl)
  })

  let timeoutId: ReturnType<typeof setTimeout> | null = null
  const onAbort = (): void => {
    callbackReject?.(new Error('Gemini sign-in was cancelled.'))
  }
  signal?.addEventListener('abort', onAbort, { once: true })

  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => {
        server.off('error', reject)
        resolve()
      })
    })
    const address = server.address()
    if (!address || typeof address === 'string') {
      throw new Error('Could not bind local OAuth callback port for Gemini sign-in.')
    }
    const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`
    const authUrl = new URL(GOOGLE_AUTH_ENDPOINT)
    authUrl.searchParams.set('client_id', clientCreds.clientId)
    authUrl.searchParams.set('redirect_uri', redirectUri)
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('access_type', 'offline')
    authUrl.searchParams.set('prompt', 'select_account consent')
    authUrl.searchParams.set('scope', GEMINI_OAUTH_SCOPES)
    authUrl.searchParams.set('code_challenge_method', 'S256')
    authUrl.searchParams.set('code_challenge', codeChallenge)
    authUrl.searchParams.set('state', state)

    timeoutId = setTimeout(() => {
      callbackReject?.(new Error('Gemini sign-in timed out. Please try again.'))
    }, LOGIN_TIMEOUT_MS)

    await openUrlInPrivateBrowser(authUrl.toString())
    const callbackUrl = await callbackPromise
    const code = callbackUrl.searchParams.get('code')
    if (!code) {
      throw new Error('Gemini sign-in did not receive an authorization code.')
    }

    const tokenRes = await getMainHttpClient().fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientCreds.clientId,
        client_secret: clientCreds.clientSecret,
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      }).toString(),
      signal
    })
    if (!tokenRes.ok) {
      throw new Error(`Google token exchange failed (HTTP ${tokenRes.status}).`)
    }
    const tokenData = (await tokenRes.json()) as {
      access_token?: string
      refresh_token?: string
      expires_in?: number
      token_type?: string
      scope?: string
    }
    if (!tokenData.access_token || !tokenData.refresh_token) {
      throw new Error('Google did not return a refreshable Gemini OAuth token.')
    }

    let email = 'Google account'
    const userRes = await getMainHttpClient().fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal
    })
    if (userRes.ok) {
      const profile = (await userRes.json()) as { email?: string }
      if (profile.email?.trim()) {
        email = profile.email.trim()
      }
    }

    const expiryDate =
      typeof tokenData.expires_in === 'number'
        ? Date.now() + tokenData.expires_in * 1000
        : Date.now() + 3600 * 1000

    return {
      tokens: {
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expiry_date: expiryDate,
        token_type: tokenData.token_type ?? 'Bearer',
        scope: tokenData.scope ?? GEMINI_OAUTH_SCOPES
      },
      email
    }
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
    signal?.removeEventListener('abort', onAbort)
    server.close()
  }
}
