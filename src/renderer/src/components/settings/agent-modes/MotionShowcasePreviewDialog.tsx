import { useMemo } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'
import { buildMotionPreviewShowcaseHtml } from '../../../../../shared/agent-modes/motion-preview-template'

type MotionShowcasePreviewDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  modeName: string
}

export function MotionShowcasePreviewDialog({
  open,
  onOpenChange,
  modeName
}: MotionShowcasePreviewDialogProps): React.JSX.Element {
  const t = useTranslate()
  const html = useMemo(() => buildMotionPreviewShowcaseHtml(modeName), [modeName])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-full max-w-4xl flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Sparkles className="size-4" />
            {t('settings.agentModes.motionPreview.title', 'Frontend motion & interaction sampler')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'settings.agentModes.motionPreview.description',
              'Hover and click each style card to test its feel, then copy the selected CSS motion tokens for Gemini & Claude.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-105 flex-1 overflow-hidden rounded-lg border border-border bg-background">
          <iframe
            title={t(
              'settings.agentModes.motionPreview.iframeTitle',
              '{{appName}} Frontend Motion Sampler'
            )}
            sandbox="allow-scripts"
            srcDoc={html}
            className="h-120 w-full border-0"
          />
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t('settings.agentModes.motionPreview.close', 'Close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
