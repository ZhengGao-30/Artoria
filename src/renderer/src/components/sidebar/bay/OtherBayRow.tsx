import './bay.css'
import type React from 'react'
import { ChevronRight, FlaskConical, Hammer } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { ENGINEERING_MODE_ID } from '../../../../../shared/agent-modes/agent-mode-ids'
import { setActiveAgentMode } from '@/app-shell/chrome/SkyBarBaySwitch'
import { useActiveBay } from '../worktree-list/listing/use-agent-mode-sidebar-catalog'
import { otherBay } from './bay-filter'
import { useBayCounts } from './use-bay-counts'

/** The other bay, one click away: a flat row with its gem, name and how many trails wait there; click switches. */
export function OtherBayRow(): React.JSX.Element | null {
  const t = useTranslate()
  const bay = useActiveBay()
  const other = bay ? otherBay(bay) : null
  const counts = useBayCounts(other)
  if (!other) {
    return null
  }
  const engineering = other === ENGINEERING_MODE_ID
  const Icon = engineering ? Hammer : FlaskConical
  return (
    <button
      type="button"
      className="sky-other-bay"
      data-other-bay-row=""
      onClick={() => setActiveAgentMode(other)}
    >
      <span className="sky-bay-gem" aria-hidden>
        <Icon size={13} strokeWidth={1.8} />
      </span>
      <span className="sky-other-bay-name">
        {engineering
          ? t('artoria.wp2.banner.engineering', 'Engineering Bay')
          : t('artoria.wp2.banner.research', 'Research Bay')}
      </span>
      <em className="sky-other-bay-count">
        {t('artoria.wp2.otherBay.waiting', '{{count}} trails waiting', {
          count: counts.trails,
          defaultValue_one: '{{count}} trail waiting'
        })}
      </em>
      <ChevronRight className="sky-other-bay-chevron" size={14} strokeWidth={1.7} aria-hidden />
    </button>
  )
}
