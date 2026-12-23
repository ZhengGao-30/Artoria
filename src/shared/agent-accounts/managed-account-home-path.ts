/** Managed account homes keep the account id in their path, on this host, in WSL and on a remote one alike. */
const MANAGED_HOME_PATTERNS: Readonly<Record<string, RegExp>> = {
  claude: /(?:^|[\\/])claude-profiles[\\/]([^\\/]+)[\\/]home[\\/]*$/i,
  codex: /(?:^|[\\/])codex-accounts[\\/]([^\\/]+)[\\/]home[\\/]*$/i,
  gemini: /(?:^|[\\/])managed-data-accounts[\\/]gemini[\\/]([^\\/]+)[\\/]*$/i
}

/** The saved account whose own folder `homePath` is; null for a system default or a custom folder. */
export function extractManagedAccountIdFromHomePath(
  provider: string,
  homePath: string | null | undefined
): string | null {
  const pattern = Object.hasOwn(MANAGED_HOME_PATTERNS, provider)
    ? MANAGED_HOME_PATTERNS[provider]
    : undefined
  return (homePath && pattern?.exec(homePath.trim())?.[1]) || null
}
