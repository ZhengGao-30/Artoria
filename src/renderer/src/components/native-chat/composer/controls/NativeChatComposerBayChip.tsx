import { FlaskConical, Sparkles, Wrench } from 'lucide-react'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { useNativeChatOwnerBay } from './use-native-chat-owner-bay'

/** The bay (科研 / 工程) or custom team of this chat's own project, as the console's first chip; none when unbound.
 *  Neutral like every chip: the mode icon and name carry the bay, no colour. */
export function NativeChatComposerBayChip(): React.JSX.Element | null {
  const t = useTranslate()
  const preferCjk = useIntlLocale().startsWith('zh')
  const bay = useNativeChatOwnerBay()
  if (!bay) {
    return null
  }
  if (bay.kind === 'custom') {
    return (
      <span
        className="art-chip astral-chip"
        data-astral-bay="custom"
        title={t('astralChat.bay.customTitle', 'Custom team: {{name}}', { name: bay.name })}
      >
        <Sparkles aria-hidden className="size-3.5 shrink-0" />
        <b className="min-w-0 max-w-[120px] truncate">
          {splitBilingualLabel(bay.name, preferCjk).primary}
        </b>
      </span>
    )
  }
  const research = bay.kind === 'research'
  const label = research
    ? t('astralChat.bay.research', 'Research')
    : t('astralChat.bay.engineering', 'Engineering')
  const Icon = research ? FlaskConical : Wrench
  return (
    <span
      className="art-chip astral-chip"
      data-astral-bay={bay.kind}
      title={t('astralChat.bay.title', '{{bay}} bay', { bay: label })}
    >
      <Icon aria-hidden className="size-3.5" />
      <b>{label}</b>
    </span>
  )
}
