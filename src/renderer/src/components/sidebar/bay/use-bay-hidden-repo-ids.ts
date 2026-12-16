import { useMemo } from 'react'
import { useAppStore } from '@/store'
import type { Repo } from '../../../../../shared/repository/repo-types'

/**
 * The store's projects missing from the mode-filtered `repos` (another bay's or another team's), whose rows leave the
 * list too. The filter only drops projects, so an equal length means nothing is hidden.
 */
export function useBayHiddenRepoIds(repos: readonly Repo[]): ReadonlySet<string> | undefined {
  const storeRepos = useAppStore((s) => s.repos)
  return useMemo(() => {
    if (repos === storeRepos || repos.length === storeRepos.length) {
      return undefined
    }
    const shown = new Set(repos.map((repo) => repo.id))
    return new Set(storeRepos.filter((repo) => !shown.has(repo.id)).map((repo) => repo.id))
  }, [repos, storeRepos])
}
