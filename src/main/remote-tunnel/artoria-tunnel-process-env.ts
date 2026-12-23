import process from 'node:process'

const PASSED_ENV_NAMES = new Set([
  // Finding and loading the program.
  'PATH',
  'PATHEXT',
  'SYSTEMROOT',
  'SYSTEMDRIVE',
  'WINDIR',
  // Its own config, certificate and temporary folders.
  'HOME',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'TEMP',
  'TMP',
  'TMPDIR',
  // Reaching Cloudflare through a proxy or a private certificate authority.
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'ALL_PROXY',
  'NO_PROXY',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  // Log text and times.
  'LANG',
  'LC_ALL',
  'TZ'
])

/** cloudflared talks to the internet, so it never sees Artoria's API keys, tokens or agent settings. */
export function tunnelProcessEnv(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [name, value] of Object.entries(source)) {
    if (value !== undefined && PASSED_ENV_NAMES.has(name.toUpperCase())) {
      env[name] = value
    }
  }
  return env
}
