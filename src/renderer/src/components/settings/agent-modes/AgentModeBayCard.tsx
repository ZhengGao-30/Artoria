import type React from 'react'
import { FlaskConical, Hammer, Star } from 'lucide-react'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import { getIntlLocale } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentModeProfile } from '../../../../../shared/agent-modes/agent-mode-types'
import { getBuiltInAgentMode } from '../../../../../shared/agent-modes/agent-mode-presets'
import { AgentModeChipIcon } from './agent-mode-art'
import { AgentModeKnightAvatar, splitBilingualLabel } from './agent-mode-knights'

/** The agents a bay's rules dispatch, in rule order, each once. */
export function agentModeBayKnights(mode: AgentModeProfile): string[] {
  return [
    ...new Set(mode.routes.filter((route) => route.enabled).map((route) => route.endpoint.agent))
  ]
}

/** One bay (mode) as a flat tile: pick it to edit, "set as current" to make it the active bay (left bay line). */
export function AgentModeBayCard({
  mode,
  active,
  selected,
  onSelect,
  onActivate
}: {
  mode: AgentModeProfile
  /** The bay the app runs in now. */
  active: boolean
  /** The bay shown in the editor below. */
  selected: boolean
  onSelect: () => void
  onActivate: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const decorations = useAnimeDecorations()
  const builtInKind = mode.kind === 'custom' ? null : mode.kind
  const knights = agentModeBayKnights(mode)
  const title =
    mode.kind === 'research' && mode.builtIn
      ? t('artoria.wp4.bay.research', 'Research bay')
      : mode.kind === 'engineering' && mode.builtIn
        ? t('artoria.wp4.bay.engineering', 'Engineering bay')
        : splitBilingualLabel(mode.name, getIntlLocale().startsWith('zh')).primary
  // The presets' long English brief reads as a short localized line; an edited description stays the user's own.
  const untouchedPreset =
    mode.builtIn && mode.description === getBuiltInAgentMode(mode.id)?.description
  const description = !untouchedPreset
    ? mode.description
    : mode.kind === 'research'
      ? t(
          'artoria.r4c2.bay.researchDescription',
          'Claude leads ideas and papers; fail-fast experiments, audited before any GPU run.'
        )
      : t(
          'artoria.r4c2.bay.engineeringDescription',
          'Claude builds frontend, backend and architecture; UI is previewed in a style sampler first.'
        )
  return (
    <div
      data-art-bay-card={mode.kind}
      data-selected={selected ? '' : undefined}
      data-active={active ? '' : undefined}
      data-bay-scope={builtInKind ?? undefined}
    >
      <button
        type="button"
        data-art-bay-select=""
        aria-pressed={selected}
        aria-label={t('artoria.wp4.bay.edit', 'Edit {{name}}', { name: title })}
        onClick={onSelect}
      />
      <div data-art-bay-text="">
        <h3>
          {builtInKind ? (
            <span className="art-gem" data-bay-scope={builtInKind}>
              {decorations ? (
                <AgentModeChipIcon kind={mode.kind} />
              ) : builtInKind === 'research' ? (
                <FlaskConical className="size-3.5" />
              ) : (
                <Hammer className="size-3.5" />
              )}
            </span>
          ) : (
            <span className="art-gem">
              <Star className="size-3.5" />
            </span>
          )}
          <span className="min-w-0 truncate">{title}</span>
        </h3>
        <p>{description}</p>
        <div data-art-bay-foot="">
          {active ? (
            <span data-art-bay-current="">{t('artoria.wp4.bay.current', 'In use')}</span>
          ) : (
            <button type="button" data-art-bay-activate="" onClick={onActivate}>
              {t('artoria.wp4.bay.setCurrent', 'Set as current')}
            </button>
          )}
          {knights.length > 0 ? (
            <span data-art-avatar-stack="">
              {knights.slice(0, 5).map((agent) => (
                <AgentModeKnightAvatar key={agent} agent={agent} size={24} />
              ))}
            </span>
          ) : null}
          <span data-art-bay-count="">
            {t('artoria.wp4.bay.counts', 'Agents: {{agents}} · Rules: {{rules}}', {
              agents: knights.length,
              rules: mode.routes.length
            })}
          </span>
        </div>
      </div>
    </div>
  )
}
