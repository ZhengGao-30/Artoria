import { FolderPlus, History, MessageSquarePlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import logo from '@/assets/brand/app-logo.webp'
import { useTranslate } from '@/i18n/use-translate'
import { AstralStarIcon } from '@/components/native-chat/composer/controls/AstralStarIcon'
import './landing.css'

export const LANDING_ACTION_BUTTON_CLASS =
  'inline-flex items-center gap-1.5 rounded-md px-2 h-8 text-[13px] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring landing-ghost'

function greetingKey(hour: number): 'night' | 'morning' | 'afternoon' | 'evening' {
  return hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
}

/** The screen's question as one solid headline, with the greeting and one line of help under it. */
export function LandingGreeting(): React.JSX.Element {
  const t = useTranslate()
  const [part] = useState(() => greetingKey(new Date().getHours()))
  const greeting = {
    night: t('astralChat.landing.greetNight', 'Still up'),
    morning: t('astralChat.landing.greetMorning', 'Good morning'),
    afternoon: t('astralChat.landing.greetAfternoon', 'Good afternoon'),
    evening: t('astralChat.landing.greetEvening', 'Good evening')
  }[part]
  const greetingLine = t('astralChat.landing.greetingLine', '{{greeting}}, Commander.', {
    greeting
  })
  const question = t('astralChat.landing.question', 'Which {{agent}} takes this on today?', {
    agent: t('astralChat.landing.agent', 'agent')
  })
  return (
    <div className="landing-rise">
      <h1 className="landing-headline">{question}</h1>
      <p className="landing-help">
        {greetingLine}
        {/[。！？]$/.test(greetingLine) ? '' : ' '}
        {t(
          'astralChat.landing.help',
          'Tell me the task, and it goes to the right agent. Both bays are lit.'
        )}
      </p>
    </div>
  )
}

/** A console-shaped button that opens the real new-conversation flow. */
export function LandingConsoleButton({
  placeholder,
  chips,
  onClick
}: {
  placeholder: string
  chips: ReactNode
  onClick: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="landing-console-wrap landing-rise" style={{ animationDelay: '70ms' }}>
      <div className="landing-console-tab">
        <img src={logo} alt="" aria-hidden className="landing-console-tab-avatar" />
        {t('astralChat.landing.consoleTab', 'New conversation · Artoria dispatches')}
      </div>
      <button type="button" onClick={onClick} className="landing-console">
        <span className="landing-console-field">{placeholder}</span>
        <span className="landing-console-strip">
          {chips}
          <span className="flex-1" />
          <span aria-hidden className="landing-console-send">
            <AstralStarIcon className="size-4" />
          </span>
        </span>
      </button>
    </div>
  )
}

/** Real quick actions under the console (no fake prompt prefill: the composer takes none). */
export function LandingQuickActions({
  hasProjects,
  onNewChat,
  onAddProject,
  onResume
}: {
  hasProjects: boolean
  onNewChat: () => void
  onAddProject: () => void
  onResume?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="landing-rise mt-3 flex flex-wrap gap-2" style={{ animationDelay: '140ms' }}>
      {hasProjects ? (
        <button type="button" className={LANDING_ACTION_BUTTON_CLASS} onClick={onNewChat}>
          <MessageSquarePlus className="size-3.5" />
          {t('astralChat.landing.actionNewChat', 'Start a conversation')}
        </button>
      ) : null}
      {onResume ? (
        <button type="button" className={LANDING_ACTION_BUTTON_CLASS} onClick={onResume}>
          <History className="size-3.5" />
          {t('astralChat.landing.actionResume', 'Resume the last trail')}
        </button>
      ) : null}
      <button type="button" className={LANDING_ACTION_BUTTON_CLASS} onClick={onAddProject}>
        <FolderPlus className="size-3.5" />
        {t('auto.components.Landing.f9eaa9e12d', 'Add project')}
      </button>
    </div>
  )
}
