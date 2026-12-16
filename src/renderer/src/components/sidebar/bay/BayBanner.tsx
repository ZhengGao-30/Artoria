import './bay.css'
import type React from 'react'
import { FlaskConical, Hammer, Sparkles } from 'lucide-react'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { ENGINEERING_MODE_ID } from '../../../../../shared/agent-modes/agent-mode-ids'
import {
  useActiveBay,
  useActiveCustomMode
} from '../worktree-list/listing/use-agent-mode-sidebar-catalog'
import { useBayCounts } from './use-bay-counts'

/**
 * The star map's head: a 44px row with the active bay's (or custom team's) gem, name and project count (trail counts
 * live on the project rows).
 */
export function BayBanner(): React.JSX.Element | null {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const bay = useActiveBay()
  const customMode = useActiveCustomMode()
  const counts = useBayCounts(bay ?? customMode?.id ?? null)
  if (!bay && !customMode) {
    return null
  }
  const engineering = bay === ENGINEERING_MODE_ID
  const Icon = customMode ? Sparkles : engineering ? Hammer : FlaskConical
  const title = customMode
    ? splitBilingualLabel(customMode.name, preferCjk).primary
    : engineering
      ? t('artoria.wp2.banner.engineering', 'Engineering Bay')
      : t('artoria.wp2.banner.research', 'Research Bay')
  return (
    <section className="sky-bay-banner" data-bay-banner="">
      <span className="sky-bay-gem" aria-hidden>
        <Icon size={13} strokeWidth={1.8} />
      </span>
      <h2 className="sky-bay-banner-title" title={customMode?.name}>
        {title}
      </h2>
      <p className="sky-bay-banner-counts">
        {t('artoria.g3.banner.projects', '{{count}} projects', {
          count: counts.projects,
          defaultValue_one: '{{count}} project'
        })}
      </p>
    </section>
  )
}
