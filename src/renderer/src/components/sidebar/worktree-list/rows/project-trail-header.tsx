import { useMemo } from 'react'
import type React from 'react'
import { Folder } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { normalizeAgentModesSettings } from '../../../../../../shared/agent-modes/agent-mode-settings-normalizer'

/** A project heads its star trails with a plain folder glyph. */
export function ProjectTrailGlyph(): React.JSX.Element {
  return <Folder className="sky-project-glyph size-3.5" strokeWidth={1.7} aria-hidden />
}

/** Plain section headings read as project names; the 科研/工程 mode sections keep a stronger tone. */
export function sectionHeaderTitleTone(modeSection: boolean): string {
  return modeSection
    ? 'text-[13px] font-semibold text-worktree-sidebar-foreground/85'
    : 'text-[12.5px] font-semibold text-worktree-sidebar-foreground/80'
}

/** In a bay or a custom team, a project bound to no mode (or to one since deleted) stays listed and says so. */
function useUnbound(repoId: string | undefined): boolean {
  const binding = useAppStore((s) =>
    repoId ? s.settings?.agentModeProjectBindings?.[repoId] : undefined
  )
  const rawModes = useAppStore((s) => (binding ? s.settings?.agentModes : undefined))
  const modeIds = useMemo(
    () => new Set(normalizeAgentModesSettings(rawModes).modes.map((mode) => mode.id)),
    [rawModes]
  )
  if (!repoId) {
    return false
  }
  return !binding || !modeIds.has(binding)
}

export function ProjectTrailCount({
  count,
  repo
}: {
  count: number
  repo?: Pick<Repo, 'id'>
}): React.JSX.Element | null {
  const t = useTranslate()
  const unbound = useUnbound(repo?.id)
  if (count <= 0 && !unbound) {
    return null
  }
  return (
    <>
      {unbound ? (
        <span className="art-chip sky-unbound-chip">{t('artoria.r4c2.unbound', 'No bay')}</span>
      ) : null}
      {count > 0 ? (
        <em className="sky-trail-count">
          {t('artoria.wp2.trails', '{{count}} trails', {
            count,
            defaultValue_one: '{{count}} trail'
          })}
        </em>
      ) : null}
    </>
  )
}
