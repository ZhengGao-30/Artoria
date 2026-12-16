import '../native-chat/appearance/astral-chat-tokens.css'
import './mode-ai-assist-bar.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Lock, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAgentModeModelCatalog } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import {
  computeAgentModeDiff,
  isEmptyAgentModeDiff
} from '../../../../shared/agent-modes/agent-mode-architect-diff'
import {
  AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH,
  isAgentModeArchitectAdvisorAgent,
  type AgentModeArchitectAdvisorAgent,
  type AgentModeDiffSummary
} from '../../../../shared/agent-modes/agent-mode-architect-types'
import { normalizeAgentModesSettings } from '../../../../shared/agent-modes/agent-mode-settings-normalizer'
import type { AgentModeProfile } from '../../../../shared/agent-modes/agent-mode-types'
import {
  applyAgentModeWithUndo,
  architectAvailableAgents,
  architectModelCatalog,
  cancelAgentModeAiAssist,
  defaultArchitectAdvisorAgent,
  newAgentModeAiAssistRequestId,
  requestAgentModeAiAssist
} from './agent-mode-ai-assist-client'
import { AgentModeDiffPreview } from './AgentModeDiffPreview'

type AssistPhase =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'failed'; error: string; instruction: string }
  | {
      kind: 'preview'
      instruction: string
      summary: string
      before: AgentModeProfile
      proposed: AgentModeProfile | null
      diff: AgentModeDiffSummary | null
      /** JSON of the stored mode when the request went out; any later edit makes the preview stale. */
      snapshot: string
    }

const IDLE: AssistPhase = { kind: 'idle' }

function useExampleHints(): string[] {
  const t = useTranslate()
  return [
    t(
      'agentModes.aiAssist.hint.tests',
      'Add a unit test and coverage route for Claude with write access'
    ),
    t(
      'agentModes.aiAssist.hint.readOnlyReview',
      'Make the review step read-only and spell out when it triggers'
    ),
    t('agentModes.aiAssist.hint.roleNotes', 'Give every route a clear role description')
  ]
}

/**
 * ✨ AI 调分工: describe a change in plain words, review the diff, then apply it with undo. The AI runs in a
 * tool-free sandbox and only drafts data; nothing is written until the user confirms.
 */
export function ModeAiAssistBar({
  mode,
  variant,
  worktreeId,
  onClose
}: {
  mode: AgentModeProfile
  variant: 'duty-desk' | 'settings'
  worktreeId?: string | null
  onClose?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const hints = useExampleHints()
  const storedAgentModes = useAppStore((s) => s.settings?.agentModes)
  const disabledTuiAgents = useAppStore((s) => s.settings?.disabledTuiAgents)
  const [instruction, setInstruction] = useState('')
  const [advisor, setAdvisor] = useState<AgentModeArchitectAdvisorAgent>(() =>
    defaultArchitectAdvisorAgent(mode)
  )
  const [phase, setPhase] = useState<AssistPhase>(IDLE)
  const requestIdRef = useRef<string | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const modelsByAgent = useAgentModeModelCatalog(
    [
      mode.frontDesk.agent,
      ...mode.routes.flatMap((route) => [route.endpoint.agent, route.fallback?.agent ?? '']),
      'antigravity',
      'claude'
    ],
    worktreeId
  )

  // The stored mode, not the prop, decides staleness: Settings and the Duty Desk can both edit it.
  const stored = useMemo(() => {
    const found =
      normalizeAgentModesSettings(storedAgentModes).modes.find((item) => item.id === mode.id) ??
      null
    return { mode: found, json: found ? JSON.stringify(found) : null }
  }, [storedAgentModes, mode.id])

  useEffect(() => {
    inputRef.current?.focus()
    return () => {
      const pending = requestIdRef.current
      requestIdRef.current = null
      if (pending) {
        cancelAgentModeAiAssist(pending)
      }
    }
  }, [])

  const loading = phase.kind === 'loading'
  const stale = phase.kind === 'preview' && phase.snapshot !== stored.json
  const empty = phase.kind === 'preview' && (!phase.diff || isEmptyAgentModeDiff(phase.diff))

  const submit = (text: string): void => {
    const trimmed = text.trim().slice(0, AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH)
    if (!trimmed || requestIdRef.current) {
      return
    }
    const before = stored.mode ?? mode
    const snapshot = JSON.stringify(before)
    const requestId = newAgentModeAiAssistRequestId()
    requestIdRef.current = requestId
    setInstruction(trimmed)
    setPhase({ kind: 'loading' })
    void requestAgentModeAiAssist({
      kind: 'edit-mode',
      requestId,
      mode: before,
      instruction: trimmed,
      availableAgents: architectAvailableAgents(disabledTuiAgents),
      modelsByAgent: architectModelCatalog(modelsByAgent),
      advisor: { agent: advisor },
      locale
    }).then((result) => {
      if (requestIdRef.current !== requestId) {
        return
      }
      requestIdRef.current = null
      if (!result.ok) {
        setPhase(
          result.canceled ? IDLE : { kind: 'failed', error: result.error, instruction: trimmed }
        )
        return
      }
      // An edit never renames, retypes or un-builds-in the mode it was asked about.
      const proposed = result.proposedMode
        ? { ...result.proposedMode, id: before.id, kind: before.kind, builtIn: before.builtIn }
        : null
      setPhase({
        kind: 'preview',
        instruction: trimmed,
        summary: (result.summary || result.reply).trim(),
        before,
        proposed,
        diff: proposed ? computeAgentModeDiff(before, proposed) : null,
        snapshot
      })
    })
  }

  const cancel = (): void => {
    const pending = requestIdRef.current
    if (!pending) {
      return
    }
    requestIdRef.current = null
    cancelAgentModeAiAssist(pending)
    setPhase(IDLE)
  }

  const close = (): void => {
    cancel()
    onClose?.()
  }

  const apply = (): void => {
    if (phase.kind !== 'preview' || !phase.proposed || stale) {
      return
    }
    const outcome = applyAgentModeWithUndo({
      mode: phase.proposed,
      activate: false,
      successMessage: t('agentModes.aiAssist.applied', 'AI route changes applied'),
      undoLabel: t('agentModes.aiAssist.undo', 'Undo')
    })
    if (!outcome.ok) {
      toast.error(t('agentModes.aiAssist.modeLimit', 'No room for more teams. Delete one first.'))
      return
    }
    setInstruction('')
    setPhase(IDLE)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    submit(instruction)
  }

  const advisorLabel = t('agentModes.aiAssist.advisor', 'AI advisor')
  return (
    <div
      className="mode-ai-assist"
      data-variant={variant}
      role="region"
      aria-label={t('agentModes.aiAssist.title', 'Tune routes with AI')}
    >
      <div className="mode-ai-assist-head">
        <p className="mode-ai-assist-trust">
          <Lock className="size-3 shrink-0" aria-hidden />
          <span>
            {t(
              'agentModes.aiAssist.trust',
              "Tool-free sandbox · changes only this bay's routes, after you confirm the preview"
            )}
          </span>
        </p>
        <ToggleGroup
          type="single"
          variant="segmented-pill"
          size="xs"
          value={advisor}
          disabled={loading}
          aria-label={advisorLabel}
          onValueChange={(value) => {
            if (isAgentModeArchitectAdvisorAgent(value)) {
              setAdvisor(value)
            }
          }}
        >
          <ToggleGroupItem value="antigravity" aria-label="Antigravity" title="Antigravity">
            AG
          </ToggleGroupItem>
          <ToggleGroupItem value="claude" aria-label="Claude" title="Claude">
            CL
          </ToggleGroupItem>
        </ToggleGroup>
        {onClose ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={close}
            title={t('agentModes.aiAssist.close', 'Close AI assistant')}
            aria-label={t('agentModes.aiAssist.close', 'Close AI assistant')}
          >
            <X className="size-3 text-muted-foreground" />
          </Button>
        ) : null}
      </div>

      <div className="mode-ai-assist-input">
        <Textarea
          ref={inputRef}
          rows={2}
          value={instruction}
          maxLength={AGENT_MODE_ARCHITECT_MAX_MESSAGE_LENGTH}
          disabled={loading}
          placeholder={t(
            'agentModes.aiAssist.placeholder',
            'Describe how the routes should change…'
          )}
          aria-label={t('agentModes.aiAssist.inputLabel', 'Route change request')}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Button
          type="button"
          size="xs"
          disabled={loading || !instruction.trim()}
          onClick={() => submit(instruction)}
        >
          {t('agentModes.aiAssist.preview', 'Preview')}
        </Button>
      </div>

      {phase.kind === 'idle' || phase.kind === 'failed' ? (
        <div className="mode-ai-assist-hints">
          {hints.map((hint) => (
            <button
              key={hint}
              type="button"
              className="mode-ai-assist-hint"
              onClick={() => submit(hint)}
            >
              {hint}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="mode-ai-assist-loading" role="status">
          <LoadingSpinner className="size-3.5" />
          <span>{t('agentModes.aiAssist.loading', 'Drafting a preview in the sandbox…')}</span>
          <Button type="button" variant="ghost" size="xs" onClick={cancel}>
            {t('common.cancel', 'Cancel')}
          </Button>
        </div>
      ) : null}

      {phase.kind === 'failed' ? (
        <div className="mode-ai-assist-error" role="status">
          <div className="min-w-0">
            <p>
              {t(
                'agentModes.aiAssist.failed',
                'The AI could not draft a change. Your routes are unchanged.'
              )}
            </p>
            <p className="mode-ai-assist-error-detail" title={phase.error}>
              {phase.error}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => submit(phase.instruction)}
          >
            {t('agentModes.aiAssist.retry', 'Retry')}
          </Button>
        </div>
      ) : null}

      {phase.kind === 'preview' ? (
        <AgentModeDiffPreview
          summary={phase.summary}
          before={phase.before}
          proposed={phase.proposed}
          diff={phase.diff}
          empty={empty}
          stale={stale}
          onDiscard={() => setPhase(IDLE)}
          onApply={apply}
          onRepreview={() => submit(phase.instruction)}
        />
      ) : null}
    </div>
  )
}
