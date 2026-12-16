import { useMemo } from 'react'
import type React from 'react'
import { FlaskConical, Hammer } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { useBayNeedsAttention } from '@/components/sidebar/bay/use-bay-attention'
import { normalizeAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../shared/agent-modes/agent-mode-ids'
import { SkyBarCustomBayMenu } from './SkyBarCustomBayMenu'

/** Writes the active mode the same way Settings › 智能体模式 does (`html[data-bay]` follows it; bays carry no tint). */
export function setActiveAgentMode(modeId: string): void {
  const { settings, updateSettings } = useAppStore.getState()
  const agentModes = normalizeAgentModesSettings(settings?.agentModes)
  if (agentModes.activeModeId === modeId || !agentModes.modes.some((mode) => mode.id === modeId)) {
    return
  }
  void updateSettings({
    agentModes: normalizeAgentModesSettings({ ...agentModes, activeModeId: modeId })
  })
}

const BAYS = [
  { id: RESEARCH_MODE_ID, Icon: FlaskConical },
  { id: ENGINEERING_MODE_ID, Icon: Hammer }
] as const

function BayButton({
  id,
  Icon,
  active,
  label
}: {
  id: (typeof BAYS)[number]['id']
  Icon: (typeof BAYS)[number]['Icon']
  active: boolean
  label: string
}): React.JSX.Element {
  const t = useTranslate()
  // Only a bay you are not in gets the dot: its unread trails are out of sight.
  const attention = useBayNeedsAttention(id, !active)
  return (
    <button
      type="button"
      // The one selection mark: the accent line under the current bay.
      className={active ? 'art-sel-line' : undefined}
      aria-pressed={active}
      title={
        attention ? t('artoria.r4c2.bay.attention', '{{bay}} · needs you', { bay: label }) : label
      }
      onClick={() => setActiveAgentMode(id)}
    >
      <Icon size={15} strokeWidth={1.7} aria-hidden />
      <span className="sky-bay-label">{label}</span>
      {attention ? <span className="sky-bay-dot" data-sky-bay-dot="" aria-hidden /> : null}
    </button>
  )
}

/** 科研 / 工程 / 自定义 ▾ bay switch. The third tab carries a custom active mode's name and opens the saved teams. */
export function SkyBarBaySwitch(): React.JSX.Element {
  const t = useTranslate()
  const rawModes = useAppStore((s) => s.settings?.agentModes)
  const agentModes = useMemo(() => normalizeAgentModesSettings(rawModes), [rawModes])
  const active = agentModes.activeModeId
  const label = (id: string): string =>
    id === RESEARCH_MODE_ID
      ? t('artoria.wp2.bay.research', 'Research')
      : t('artoria.wp2.bay.engineering', 'Engineering')
  return (
    <div
      className="sky-bay-switch"
      role="group"
      aria-label={t('artoria.wp2.bay.switchLabel', 'Bay')}
      data-sky-no-drag=""
    >
      {BAYS.map(({ id, Icon }) => (
        <BayButton key={id} id={id} Icon={Icon} active={active === id} label={label(id)} />
      ))}
      <SkyBarCustomBayMenu agentModes={agentModes} onActivate={setActiveAgentMode} />
    </div>
  )
}
