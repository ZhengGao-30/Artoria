import React from 'react'
import { Plus } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { AnimeNavIcon } from '@/components/shell-icons/AnimeNavIcon'
import { ClickSpark } from '@/vendor/react-bits/ClickSpark'

/** The list's primary action: the same new-workspace composer the project headers and Mod+N open. */
export function SidebarNewConversationButton(): React.JSX.Element {
  const t = useTranslate()
  return (
    <ClickSpark count={12} radius={46}>
      <button
        type="button"
        data-sidebar-new-conversation=""
        onClick={() =>
          useAppStore.getState().openModal('new-workspace-composer', { telemetrySource: 'sidebar' })
        }
        className="sidebar-new-conversation mb-2 flex h-10 w-full items-center gap-2.5 rounded-xl bg-raised-fill px-3 text-left text-[13px] font-medium text-worktree-sidebar-accent-foreground transition-colors duration-[120ms] ease-out hover:bg-worktree-sidebar-foreground/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/80"
      >
        <AnimeNavIcon name="new-conversation" fallback={Plus} size={20} strokeWidth={2} />
        <span className="min-w-0 flex-1 truncate">
          {t('agShell.sidebar.newConversation', 'New Conversation')}
        </span>
      </button>
    </ClickSpark>
  )
}
