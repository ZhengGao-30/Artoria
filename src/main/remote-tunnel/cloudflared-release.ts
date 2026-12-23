/** Digests are the ones GitHub and Cloudflare publish at https://github.com/cloudflare/cloudflared/releases/tag/2026.12.2 */
export const CLOUDFLARED_VERSION = '2026.12.2'

const RELEASE_BASE = `https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}`

export type CloudflaredReleaseAsset = {
  url: string
  archive: 'none' | 'tgz'
  downloadBytes: number
  downloadSha256: string
  /** The file that runs; for a `.tgz` this is the one inside it. */
  binarySha256: string
}

export type CloudflaredReleaseLookup = (
  platform: NodeJS.Platform,
  arch: string
) => CloudflaredReleaseAsset | null

function plainAsset(name: string, bytes: number, sha256: string): CloudflaredReleaseAsset {
  return {
    url: `${RELEASE_BASE}/${name}`,
    archive: 'none',
    downloadBytes: bytes,
    downloadSha256: sha256,
    binarySha256: sha256
  }
}

// Cloudflare publishes no Windows arm64 build.
const RELEASE_ASSETS: Readonly<Record<string, CloudflaredReleaseAsset>> = {
  'win32/x64': plainAsset(
    'cloudflared-windows-amd64.exe',
    56_006_800,
    '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'
  ),
  'linux/x64': plainAsset(
    'cloudflared-linux-amd64',
    40_733_367,
    '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2'
  ),
  'linux/arm64': plainAsset(
    'cloudflared-linux-arm64',
    38_129_246,
    '4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947'
  ),
  'darwin/x64': {
    url: `${RELEASE_BASE}/cloudflared-darwin-amd64.tgz`,
    archive: 'tgz',
    downloadBytes: 22_082_726,
    downloadSha256: 'f64432dc7b116f78f70853900cc2bb2fd8bc2d9b38acd704b23dcdce2cacfa97',
    binarySha256: '9baf2bba0c2d8e7cf4e78e7a452cd69a045d4c02d4b46e2267d2bb8e5230bbe7'
  },
  'darwin/arm64': {
    url: `${RELEASE_BASE}/cloudflared-darwin-arm64.tgz`,
    archive: 'tgz',
    downloadBytes: 20_120_113,
    downloadSha256: '9a01239dc2fbdb1af4b7ea7230db612069ae2e6a2ca4466ee70e18b04b7156e3',
    binarySha256: 'fc141a98e7ea45a691b9c5b72fde614b1e5f17bf4ae3e499084a8da6d6595082'
  }
}

export const findCloudflaredRelease: CloudflaredReleaseLookup = (platform, arch) =>
  RELEASE_ASSETS[`${platform}/${arch}`] ?? null
