import type { JSX } from 'react'
import { Bot, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { HideSidebarMenu } from '@/components/sidebar/chrome/sidebar-nav-controls'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'

/**
 * The Bots section before the first bot: one plain row to make one. Skip (or right-click › Hide) turns
 * bots off, the same switch as Settings › Bots › Enable bots, so turning that on brings the section back.
 * A web client has no Bots settings page to turn them back on, so it offers no Skip; the header folds it away.
 */
export function SidebarBotsEmptyState({ onNewBot }: { onNewBot: () => void }): JSX.Element {
  const t = useTranslate()
  const updateSettings = useAppStore((s) => s.updateSettings)
  const canSkip = !isWebClientLocation()
  const skipBots = (): void => {
    void updateSettings({ botsEnabled: false })
  }

  // A plain list row (no card): one icon, the title, then New bot; Skip shows on hover like the rows' own actions.
  const card = (
    <div className="group mx-2.5 flex min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-hover-fill">
      <Bot className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.7} aria-hidden />
      <div className="min-w-0 flex-1 truncate text-[13.5px] tracking-tight text-worktree-sidebar-foreground/85">
        {t('bots.section.emptyCardTitle', 'Your AI teammate')}
      </div>
      {canSkip ? (
        <Button
          type="button"
          size="xs"
          variant="ghost-muted"
          className="can-hover:opacity-0 can-hover:group-hover:opacity-100 focus-visible:opacity-100"
          onClick={skipBots}
        >
          {t('bots.section.emptySkip', 'Skip')}
        </Button>
      ) : null}
      <Button
        type="button"
        size="icon-xs"
        variant="ghost-muted"
        onClick={onNewBot}
        aria-label={t('bots.section.newBot', 'New bot')}
      >
        <Plus />
      </Button>
    </div>
  )
  if (!canSkip) {
    return card
  }
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{card}</ContextMenuTrigger>
      <HideSidebarMenu onHide={skipBots} />
    </ContextMenu>
  )
}
