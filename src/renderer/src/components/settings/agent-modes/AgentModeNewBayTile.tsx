import type React from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'

/** The dashed last tile: a new bay copied from the one being edited. */
export function AgentModeNewBayTile({ onCreate }: { onCreate: () => void }): React.JSX.Element {
  const t = useTranslate()
  return (
    <button type="button" data-art-new-bay="" onClick={onCreate}>
      <span aria-hidden>
        <Plus className="size-4" />
      </span>
      {t('artoria.wp4.bay.new', 'New bay')}
      <small>{t('artoria.wp4.bay.newHint', 'Copied from the bay you are editing')}</small>
    </button>
  )
}

/** Its sibling: describe a custom team to the AI architect in the workshop, preview, then enable it. */
export function AgentModeAiBayTile({ onCreate }: { onCreate: () => void }): React.JSX.Element {
  const t = useTranslate()
  return (
    <button type="button" data-art-new-bay="" data-art-new-bay-ai="" onClick={onCreate}>
      <span aria-hidden>
        <Sparkles className="size-4" />
      </span>
      {t('settings.agentModes.aiNewBay', 'New custom team with AI')}
      <small>{t('settings.agentModes.aiNewBayHint', 'Describe it, preview, then enable')}</small>
    </button>
  )
}
