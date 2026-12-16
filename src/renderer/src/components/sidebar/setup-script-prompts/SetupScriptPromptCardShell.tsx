import { useState } from 'react'
import { ChevronDown, SquareTerminal } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { RepoBadgeMark } from '@/components/repo/RepoBadgeLabel'
import {
  ConfigureOnlyAction,
  DetectedSetupPreview,
  DismissButton,
  InspectionErrorActions,
  PackageManagerActions,
  ReviewSetupAction,
  SetupScriptPromptBody
} from './SetupScriptPromptCardViews'
import { SetupScriptReviewDialog } from './SetupScriptReviewDialog'
import { useTranslate } from '@/i18n/use-translate'
import type { DetectedSetupPreviewContent } from '@/runtime/repo-hooks/setup-script-prompt'

type SetupScriptPromptCardShellProps = {
  repoBadgeColor: string
  repoDisplayName: string
  isInspectionError: boolean
  sharedSetupIgnored: boolean
  isPackageManagerSuggestion: boolean
  candidateSource: string | null
  candidateProvenance: string | null
  detectedSetupPreview: DetectedSetupPreviewContent | null
  isImporting: boolean
  renderedStateOk: boolean
  onDismiss: () => void
  onRetryInspection: () => void
  onConfigure: () => void
  onImport: () => void
  onSetupDraftChange: (value: string) => void
}

export function SetupScriptPromptCardShell({
  repoBadgeColor,
  repoDisplayName,
  isInspectionError,
  sharedSetupIgnored,
  isPackageManagerSuggestion,
  candidateSource,
  candidateProvenance,
  detectedSetupPreview,
  isImporting,
  renderedStateOk,
  onDismiss,
  onRetryInspection,
  onConfigure,
  onImport,
  onSetupDraftChange
}: SetupScriptPromptCardShellProps): React.JSX.Element {
  const t = useTranslate()
  const [reviewOpen, setReviewOpen] = useState(false)
  const showDetected = !isInspectionError && !sharedSetupIgnored && detectedSetupPreview !== null
  const isImport = showDetected && !detectedSetupPreview.editable
  // An editable detected script asks for review, so it opens expanded; the plain nudge stays one row until clicked.
  // Latched so a re-inspection that briefly clears the preview never folds away an edit in progress.
  const [toggled, setToggled] = useState<boolean | null>(null)
  const [autoOpened, setAutoOpened] = useState(false)
  if (!autoOpened && showDetected && detectedSetupPreview.editable) {
    setAutoOpened(true)
  }
  const expanded = toggled ?? autoOpened
  const title = isImport
    ? t('auto.components.sidebar.SetupScriptPromptCard.importTitle', 'Import setup script')
    : t('auto.components.sidebar.SetupScriptPromptCard.ff1e819a11', 'Add a setup script')
  return (
    <div
      data-setup-script-prompt-layer=""
      className="pointer-events-none absolute inset-x-0 bottom-full z-40 px-2.5 pb-1"
    >
      {/* A quiet list row like the rest of the sidebar; it opens in place for the details and actions. */}
      <div
        className={cn(
          'pointer-events-auto rounded-[6px] bg-worktree-sidebar text-worktree-sidebar-foreground transition-colors duration-[120ms] ease-out',
          expanded ? 'bg-raised-fill p-2.5 pt-1' : 'hover:bg-hover-fill'
        )}
      >
        <div className="flex h-8 items-center gap-2.5 pl-2.5">
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/80 rounded-md"
            aria-expanded={expanded}
            onClick={() => setToggled(!expanded)}
          >
            <SquareTerminal className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="shrink-0 text-[13px]">{title}</span>
            <span className="flex min-w-0 shrink items-center gap-1 text-xs text-muted-foreground">
              <RepoBadgeMark color={repoBadgeColor} />
              <span className="truncate">{repoDisplayName}</span>
            </span>
            <ChevronDown
              className={cn(
                'ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-[120ms]',
                expanded && 'rotate-180'
              )}
              aria-hidden
            />
          </button>
          <DismissButton onDismiss={onDismiss} />
        </div>
        {expanded ? (
          <div className="px-1">
            <p className="mt-1 text-xs leading-snug text-muted-foreground">
              <SetupScriptPromptBody
                isInspectionError={isInspectionError}
                sharedSetupIgnored={sharedSetupIgnored}
                isPackageManagerSuggestion={isPackageManagerSuggestion}
                candidateSource={candidateProvenance ?? candidateSource}
              />
            </p>

            {showDetected && detectedSetupPreview.editable ? (
              <DetectedSetupPreview
                setup={detectedSetupPreview.setup}
                onSetupChange={onSetupDraftChange}
                provenance={candidateProvenance}
              />
            ) : null}

            {isInspectionError ? (
              <InspectionErrorActions onRetry={onRetryInspection} onConfigure={onConfigure} />
            ) : sharedSetupIgnored ? (
              <ConfigureOnlyAction onConfigure={onConfigure} />
            ) : detectedSetupPreview && isPackageManagerSuggestion ? (
              <PackageManagerActions
                isSaving={isImporting}
                onSave={onImport}
                onConfigure={onConfigure}
              />
            ) : detectedSetupPreview ? (
              <ReviewSetupAction onReview={() => setReviewOpen(true)} />
            ) : renderedStateOk ? (
              <ConfigureOnlyAction onConfigure={onConfigure} />
            ) : null}
          </div>
        ) : null}
      </div>
      {/* Imported scripts are saved verbatim, so saving happens from a dialog that can show all of the text. */}
      {isImport ? (
        <SetupScriptReviewDialog
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          repoDisplayName={repoDisplayName}
          setup={detectedSetupPreview.setup}
          archive={detectedSetupPreview.archive}
          skippedFields={detectedSetupPreview.skippedFields}
          provenance={candidateProvenance}
          isSaving={isImporting}
          onSave={onImport}
        />
      ) : null}
    </div>
  )
}
