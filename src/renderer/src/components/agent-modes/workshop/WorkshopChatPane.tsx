import { useEffect, useRef, useState } from 'react'
import { ArrowUp, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'
import { motionSafeScrollBehavior } from '@/hooks/theme/usePrefersReducedMotion'
import type { WorkshopArchitectChat } from './use-workshop-architect-chat'

function ChatBubble({
  role,
  children,
  summary
}: {
  role: 'user' | 'assistant'
  children: React.ReactNode
  summary?: string
}): React.JSX.Element {
  return (
    <div className="cbw-chat-msg cbw-reveal" data-role={role}>
      <div className="cbw-chat-bubble">
        {children}
        {summary ? <p className="cbw-chat-summary">{summary}</p> : null}
      </div>
    </div>
  )
}

/** Multi-turn chat with the sandboxed advisor: starters, Enter to send, cancel and retry. */
export function WorkshopChatPane({
  chat,
  editing
}: {
  chat: WorkshopArchitectChat
  editing: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const [text, setText] = useState('')
  const logRef = useRef<HTMLDivElement>(null)
  const starters = [
    t('customBayWorkshop.ai.starterMolBio', 'Build a molecular biology research team'),
    t('customBayWorkshop.ai.starterFullStack', 'Build a full-stack indie product team'),
    t('customBayWorkshop.ai.starterQuant', 'Build a quant factor research team')
  ]
  const greeting = editing
    ? t(
        'customBayWorkshop.ai.greetingEdit',
        'Tell me what to change in this team: add or remove roles, switch models, tighten permissions. I only draft; nothing is saved until you confirm.'
      )
    : t(
        'customBayWorkshop.ai.greeting',
        'Describe the team you need: the field, the kind of work, and who should handle what. I will draft a blueprint on the right; nothing is saved until you confirm.'
      )

  const messageCount = chat.entries.length
  useEffect(() => {
    const log = logRef.current
    if (log) {
      log.scrollTo({ top: log.scrollHeight, behavior: motionSafeScrollBehavior() })
    }
  }, [messageCount, chat.pending, chat.error])

  const submit = (value: string): void => {
    if (chat.send(value)) {
      setText('')
    }
  }

  return (
    <div className="cbw-chat">
      <div ref={logRef} className="cbw-chat-log scrollbar-sleek" aria-live="polite">
        <ChatBubble role="assistant">{greeting}</ChatBubble>
        {chat.entries.map((entry) => (
          <ChatBubble key={entry.id} role={entry.role} summary={entry.summary}>
            {entry.content}
          </ChatBubble>
        ))}
        {chat.pending ? (
          <div className="cbw-chat-thinking cbw-reveal" role="status">
            <LoadingSpinner className="size-3.5" />
            <span>{t('customBayWorkshop.ai.thinking', 'Drafting the team…')}</span>
            <Button type="button" variant="ghost" size="xs" onClick={chat.cancel}>
              {t('customBayWorkshop.ai.cancel', 'Cancel')}
            </Button>
          </div>
        ) : null}
        {chat.error ? (
          <div className="cbw-retry-banner cbw-reveal" role="alert">
            <p>
              {t('customBayWorkshop.ai.failed', 'The draft did not come through: {{error}}', {
                error: chat.error
              })}
            </p>
            <Button type="button" variant="outline" size="xs" onClick={chat.retry}>
              <RotateCcw />
              {t('customBayWorkshop.ai.retry', 'Retry')}
            </Button>
          </div>
        ) : null}
      </div>
      <div
        className="cbw-chat-chips"
        aria-label={t('customBayWorkshop.ai.startersLabel', 'Examples')}
        role="group"
      >
        {starters.map((starter) => (
          <button
            key={starter}
            type="button"
            className="cbw-chip"
            disabled={chat.pending}
            onClick={() => submit(starter)}
          >
            {starter}
          </button>
        ))}
      </div>
      <div className="cbw-composer">
        <Textarea
          data-cbw-autofocus=""
          value={text}
          rows={2}
          className="min-h-0 flex-1"
          aria-label={t('customBayWorkshop.ai.inputLabel', 'Message to the team architect')}
          placeholder={t(
            'customBayWorkshop.ai.placeholder',
            'Describe your team or what to change… (Enter to send, Shift+Enter for a new line)'
          )}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
              return
            }
            event.preventDefault()
            submit(text)
          }}
        />
        <Button
          type="button"
          variant="cta"
          size="icon-round"
          disabled={chat.pending || !text.trim()}
          aria-label={t('customBayWorkshop.ai.send', 'Send')}
          onClick={() => submit(text)}
        >
          <ArrowUp />
        </Button>
      </div>
    </div>
  )
}
