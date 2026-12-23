import type { ChildProcess } from 'node:child_process'

const OUTPUT_TAIL_MAX_CHARS = 4_096
const TRYCLOUDFLARE_URL_PATTERN = /https:\/\/([a-z0-9-]+)\.trycloudflare\.com\b/gi
const QUICK_TUNNEL_SUBDOMAIN_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)+$/

export function extractQuickTunnelUrl(text: string): string | null {
  for (const match of text.matchAll(TRYCLOUDFLARE_URL_PATTERN)) {
    const subdomain = (match[1] ?? '').toLowerCase()
    if (subdomain !== 'api' && QUICK_TUNNEL_SUBDOMAIN_PATTERN.test(subdomain)) {
      return `https://${subdomain}.trycloudflare.com`
    }
  }
  return null
}

/** Reports the first tunnel address; the returned reader gives the last error output, for this process only. */
export function watchTunnelOutput(
  child: ChildProcess,
  onPublicUrl: (publicUrl: string) => void
): () => string {
  let urlFound = false
  let errorTail = ''
  for (const stream of [child.stdout, child.stderr]) {
    let tail = ''
    stream?.on('error', () => {})
    stream?.on('data', (chunk: Buffer | string) => {
      tail = (tail + chunk.toString()).slice(-OUTPUT_TAIL_MAX_CHARS)
      if (stream === child.stderr) {
        errorTail = tail
      }
      const publicUrl = urlFound ? null : extractQuickTunnelUrl(tail)
      if (publicUrl) {
        urlFound = true
        onPublicUrl(publicUrl)
      }
    })
  }
  return () => errorTail
}
