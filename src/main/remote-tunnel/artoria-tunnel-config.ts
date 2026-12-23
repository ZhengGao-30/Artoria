import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Never `ingress` or `tunnel` here: cloudflared would then publish something other than `--url`.
const TUNNEL_CONFIG = `# Artoria writes this file each time it starts the public tunnel.
no-autoupdate: true
`

/** Artoria's own config: without one, cloudflared follows the person's file and may ignore `--url`. */
export async function writeTunnelConfig(userDataPath: string): Promise<string> {
  const configPath = join(userDataPath, 'artoria-tunnel.yml')
  await mkdir(userDataPath, { recursive: true })
  await writeFile(configPath, TUNNEL_CONFIG)
  return configPath
}
