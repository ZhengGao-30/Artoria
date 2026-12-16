import { useState } from 'react'
import { RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** A downloaded update waiting for a restart (not while the restart is already being prepared). */
export function useUpdateReady(): boolean {
  return useAppStore((s) => s.updateStatus.state === 'downloaded' && !s.updateStatus.installing)
}

/**
 * Restart to update, in the sky bar's tools cluster. The cluster never shrinks or clips, so with the update card and
 * the attention notice stepping aside for a ready update, this is always on screen. An accent-outlined secondary button:
 * 新对话 stays the region's one accent CTA.
 */
export function TitlebarUpdatePill(): React.JSX.Element | null {
  const t = useTranslate()
  const ready = useUpdateReady()
  const [pending, setPending] = useState(false)
  if (!ready) {
    return null
  }
  const label = t('agShell.titlebar.restartToUpdate', 'Restart to Update')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-titlebar-update-pill=""
          disabled={pending}
          aria-label={label}
          className="sky-update disabled:opacity-60"
          onClick={() => {
            setPending(true)
            void window.api.updater
              .quitAndInstall()
              .catch((error: unknown) => {
                toast.error(error instanceof Error ? error.message : String(error))
              })
              .finally(() => setPending(false))
          }}
        >
          <RotateCw className="size-3.5" aria-hidden />
          <span className="sky-update-label">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
