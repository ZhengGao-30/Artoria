import { useTranslate } from '../../../../i18n/use-translate'
import { Button } from '../../../ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../../../ui/dialog'

export function GeminiAccountRemoveDialog({
  accountId,
  onClose,
  onRemove
}: {
  accountId: string | null
  onClose: () => void
  onRemove: (accountId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Dialog
      open={accountId !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('accounts.managedData.removeTitle', 'Remove managed account?')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'accounts.managedData.removeDescription',
              'Stop agents using this profile first. Removal deletes its saved credentials and conversation data. Your system login stays unchanged.'
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('accounts.managedData.cancel', 'Cancel')}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onClose()
              if (accountId) {
                onRemove(accountId)
              }
            }}
          >
            {t('accounts.managedData.remove', 'Remove')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
