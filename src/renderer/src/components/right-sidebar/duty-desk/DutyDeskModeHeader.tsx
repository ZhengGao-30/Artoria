import { Clock, Pencil, RefreshCw, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { splitBilingualLabel } from '@/components/settings/agent-modes/agent-mode-knights'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentModeProfile } from '../../../../../shared/agent-modes/agent-mode-types'

const CHECK_IN_OPTIONS = [0, 2, 5, 10, 15, 30] as const

/** The fixed choices plus any other saved interval (an AI edit may set one), so the select never shows blank. */
function checkInOptions(current: number): number[] {
  const options: number[] = [...CHECK_IN_OPTIONS]
  return options.includes(current) ? options : [...options, current].sort((a, b) => a - b)
}

/** Mode picker, its tools, the enforced-status line, the check-in row and the unbound-project notice. */
export function DutyDeskModeHeader({
  modes,
  displayMode,
  preferCjk,
  showUnboundNotice,
  onSwitchMode,
  onResetBuiltIn,
  onEditInWorkshop,
  onOpenSettings,
  onSetCheckIn,
  onReviewNow,
  onBindProject
}: {
  modes: readonly AgentModeProfile[]
  displayMode: AgentModeProfile
  preferCjk: boolean
  showUnboundNotice: boolean
  onSwitchMode: (modeId: string) => void
  onResetBuiltIn: () => void
  onEditInWorkshop: () => void
  onOpenSettings: () => void
  onSetCheckIn: (minutes: number) => void
  onReviewNow: () => void
  onBindProject: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const enabledRoutesCount = displayMode.routes.filter((route) => route.enabled).length
  const checkInMinutes = displayMode.supervisorCheckInMinutes ?? 5
  const resetLabel = t('dutyDesk.modeFormation.reset', '恢复默认分工')
  const editLabel = t('dutyDesk.modeFormation.editInWorkshop', 'Edit in workshop')
  const settingsLabel = t('dutyDesk.modeFormation.openSettings', '在设置中详细配置')
  return (
    <>
      <header className="duty-desk-mode-header">
        <div className="flex min-w-0 items-center gap-1.5">
          <h3 className="duty-desk-title shrink-0">
            {t('dutyDesk.modeFormation.title', '舱内分工')}
          </h3>
          <Select value={displayMode.id} onValueChange={onSwitchMode}>
            <SelectTrigger
              size="xs"
              className="h-6 max-w-[130px]"
              aria-label={t('dutyDesk.modeFormation.selectMode', '切换模式')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modes.map((mode) => (
                <SelectItem key={mode.id} value={mode.id}>
                  {splitBilingualLabel(mode.name, preferCjk).primary}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {displayMode.builtIn ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onResetBuiltIn}
              title={resetLabel}
              aria-label={resetLabel}
            >
              <RotateCcw className="size-3.5 text-muted-foreground" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onEditInWorkshop}
              title={editLabel}
              aria-label={editLabel}
            >
              <Pencil className="size-3.5 text-muted-foreground" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onOpenSettings}
            title={settingsLabel}
            aria-label={settingsLabel}
          >
            <SlidersHorizontal className="size-3.5 text-muted-foreground" />
          </Button>
        </div>
      </header>

      <div className="duty-desk-mode-status">
        <i aria-hidden />
        <span>
          {t('dutyDesk.modeFormation.enforcedStatus', '{{mode}}已强制生效 · {{count}} 条启用', {
            mode: splitBilingualLabel(displayMode.name, preferCjk).primary,
            count: enabledRoutesCount
          })}
        </span>
      </div>

      <div className="duty-desk-mode-checkin">
        <div className="flex min-w-0 items-center gap-1.5">
          <Clock className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate text-2xs font-medium">
            {t('dutyDesk.modeFormation.checkInLabel', '定时审查')}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Select
            value={String(checkInMinutes)}
            onValueChange={(value) => onSetCheckIn(Number(value))}
          >
            <SelectTrigger
              size="xs"
              className="h-6 w-[88px]"
              aria-label={t('dutyDesk.modeFormation.checkInInterval', '定时审查周期')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {checkInOptions(checkInMinutes).map((minutes) => (
                <SelectItem key={minutes} value={String(minutes)}>
                  {minutes === 0
                    ? t('dutyDesk.modeFormation.checkInOff', '关闭')
                    : t('dutyDesk.modeFormation.checkInMinutes', '每 {{n}} 分钟', { n: minutes })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onReviewNow}
            title={t('dutyDesk.modeFormation.reviewNow', '立即让主控巡检后台 Worker 进度')}
            aria-label={t('dutyDesk.modeFormation.reviewNow', '立即巡检')}
          >
            <RefreshCw className="size-3 text-muted-foreground" />
          </Button>
        </div>
      </div>

      {showUnboundNotice ? (
        <div className="duty-desk-mode-unbound">
          <span>{t('dutyDesk.modeFormation.unbound', '当前项目未绑定舱，聊天暂未启用此分工')}</span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="h-6 shrink-0"
            onClick={onBindProject}
          >
            {t('dutyDesk.modeFormation.bindNow', '立即绑定')}
          </Button>
        </div>
      ) : null}
    </>
  )
}
