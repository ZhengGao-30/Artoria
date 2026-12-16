import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import type {
  NativeChatBlock,
  NativeChatMessage
} from '../../../../shared/native-chat/native-chat-types'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../shared/native-chat/input/native-chat-session-options'
import type { NativeChatLiveSession } from './session/terminal/read/native-chat-live-session-contract'
import {
  NATIVE_CHAT_APPEARANCE_ROOT_CLASS,
  nativeChatAppearanceStyle
} from './appearance/native-chat-appearance-style'
import { NativeChatMessageList } from './NativeChatMessageList'
import { NativeChatComposerField } from './composer/editor/NativeChatComposerField'
import { NativeChatEmptyState } from './host-access/NativeChatEmptyState'
import { useEffect, useMemo, useState } from 'react'
import { astralAgentKey } from '../anime/AnimeMoodAvatar'
import './appearance/astral-chat-tokens.css'
import './appearance/native-chat-astral.css'
import { burstNativeChatSend } from './composer/submit/native-chat-send-burst'
import { useAnimeMotion } from '../anime/use-anime-motion'
import { AnimeMascotContext, type AnimeMascotMood } from '../anime/use-anime-mascot-mood'

const noop = (): void => {}
const COMPOSER_SCOPE = 'fixture:antigravity-stage'
const ime = { isComposing: () => false, ownsKeyDown: () => false, reset: noop, setComposing: noop }
let clock = Date.parse('2026-12-12T09:00:00Z')
const row = (
  id: string,
  role: NativeChatMessage['role'],
  blocks: NativeChatBlock[]
): NativeChatMessage => ({ id, role, timestamp: (clock += 45_000), source: 'transcript', blocks })
const text = (value: string): NativeChatBlock => ({ type: 'text', text: value })

const messages: NativeChatMessage[] = [
  row('ask-1', 'user', [text('帮我看看 onboarding 清单现在是怎么工作的？')]),
  row('reply-1', 'assistant', [
    text(
      '清单在首次启动时打开，一共四步：添加项目、选择智能体、开始一次对话、试一个斜杠命令。每完成一步会自动打勾，四步都完成后卡片就会收起。'
    )
  ]),
  row('ask-2', 'user', [text('Add a fifth step that points people at the automations page.')]),
  row('tools-2', 'assistant', [
    {
      type: 'tool-call',
      name: 'Read',
      input: { file_path: 'src/onboarding/checklist.ts' },
      callId: 'r1',
      state: 'completed'
    },
    { type: 'tool-result', output: 'export const STEPS = [...]', callId: 'r1' },
    {
      type: 'tool-call',
      name: 'Edit',
      input: { file_path: 'src/onboarding/checklist.ts' },
      callId: 'e1',
      state: 'completed'
    },
    { type: 'tool-result', output: 'ok', callId: 'e1' }
  ]),
  row('reply-2', 'assistant', [
    text(
      [
        'Done. The new step links to [Automations](https://example.com/automations) and completes when the first automation is saved. The list now ends with:',
        '',
        '```ts',
        "export const STEPS = ['project', 'agent', 'chat', 'slash', 'automation'] as const",
        '```',
        '',
        'People who already finished the original four keep the card closed, so `completedAt` still wins over the new step.'
      ].join('\n')
    )
  ])
]

const snapshot: SessionOptionDescriptor[] = [
  {
    id: 'permissionMode',
    label: 'Permissions',
    category: 'mode',
    transport: 'agent-session',
    valueSource: 'applied',
    settable: true,
    kind: {
      type: 'select',
      currentValue: 'auto',
      settingsAgent: 'claude',
      choices: [
        { value: 'ask', label: 'Ask for approval' },
        { value: 'auto', label: 'Approve for me' }
      ]
    }
  },
  {
    id: 'model',
    label: 'Model',
    category: 'model',
    transport: 'agent-session',
    valueSource: 'applied',
    settable: true,
    kind: { type: 'select', currentValue: 'opus', choices: [{ value: 'opus', label: 'Opus 5.5' }] }
  },
  {
    id: 'effort',
    label: 'Effort',
    category: 'thought_level',
    transport: 'agent-session',
    valueSource: 'applied',
    settable: true,
    kind: {
      type: 'select',
      currentValue: 'high',
      choices: [
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' }
      ]
    }
  }
]
const surface: SessionOptionsSurface = {
  getSnapshot: () => snapshot,
  subscribe: () => noop,
  setOption: async () => ({ snapshot }),
  invokeAction: async () => ({ snapshot })
}

function Composer({ working, agent }: { working: boolean; agent: string }): React.JSX.Element {
  return (
    <NativeChatComposerField
      draftScopeKey={COMPOSER_SCOPE}
      textareaRef={{ current: null }}
      draft=""
      disabled={false}
      hasPty
      canSend
      autocomplete={{ mode: 'none' }}
      mentionFiles={{ files: [], loading: false, failed: false }}
      activeSuggestion={0}
      notices={[]}
      imageAttachments={[]}
      sendButtonDisabled={false}
      isWorking={working}
      hasDraft={false}
      attachDisabled={false}
      dictationDisabled={false}
      isDictating={false}
      isDictationHoldMode={false}
      imeEnterGesture={ime}
      onDraftChange={noop}
      onTextareaSelect={noop}
      onKeyDown={noop}
      onImeSettled={noop}
      onPaste={noop}
      pickerListboxId="fixture-antigravity-stage-picker"
      onChoosePickerItem={noop}
      onRetrySkills={noop}
      onChooseMentionFile={noop}
      onRemoveImageAttachment={noop}
      onAttach={noop}
      onDictationToggle={noop}
      onDictationHoldStart={noop}
      onDictationHoldEnd={noop}
      onSend={noop}
      onStop={noop}
      sessionOptionsSurface={surface}
      sessionOptionsSnapshot={snapshot}
      agent={agent}
    />
  )
}

/** The main panel as Antigravity lays it out: the staged chat root, its column and composer.
 *  `reaction` switches the mascot from neutral to that mood after a beat; `sends` appends a prompt. */
function Stage({
  empty = false,
  working = false,
  agent = 'claude',
  reaction,
  sends = false,
  greetLate = false
}: {
  empty?: boolean
  working?: boolean
  agent?: 'claude' | 'codex' | 'grok'
  reaction?: AnimeMascotMood
  sends?: boolean
  /** Mounts the greeting after a beat, so a frame capture sees its entrance. */
  greetLate?: boolean
}) {
  const [greeting, setGreeting] = useState(!greetLate)
  useEffect(() => {
    const timer = greetLate ? setTimeout(() => setGreeting(true), 700) : undefined
    return () => clearTimeout(timer)
  }, [greetLate])
  const motionLevel = useAnimeMotion()
  const [mood, setMood] = useState<AnimeMascotMood>(working ? 'working' : 'neutral')
  const [rows, setRows] = useState(messages)
  useEffect(() => {
    const timers = [
      reaction ? setTimeout(() => setMood(reaction), 500) : undefined,
      sends
        ? setTimeout(() => {
            // What the composer's submit does at send time, then the prompt's row arriving.
            burstNativeChatSend(COMPOSER_SCOPE)
            setRows((current) => [
              ...current,
              row('ask-3', 'user', [text('Ship it 🚀 and open the PR.')])
            ])
          }, 600)
        : undefined
    ]
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [reaction, sends])
  const mascot = useMemo(() => ({ mood, agent, model: 'Opus 5.5' }), [mood, agent])
  const session: NativeChatLiveSession = {
    agent,
    sessionId: 'antigravity-stage',
    status: 'ready',
    readPhase: 'ready',
    hasMore: false,
    loadingEarlier: false,
    olderHistoryGeneration: 0,
    loadEarlier: async () => 'applied',
    messages: rows
  }
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  return (
    <div
      data-native-chat-root=""
      data-astral-chat=""
      data-astral-agent={astralAgentKey(agent)}
      data-native-chat-scheme={theme}
      data-anime-motion={motionLevel}
      data-anime-mood={mood}
      className={`${NATIVE_CHAT_APPEARANCE_ROOT_CLASS} relative isolate flex flex-col`}
      style={{ ...nativeChatAppearanceStyle({ theme }), height: 900 }}
    >
      <AnimeMascotContext value={mascot}>
        {empty ? (
          <div className="min-h-0 flex-1">
            {greeting ? <NativeChatEmptyState kind="empty" agent={agent} /> : null}
          </div>
        ) : (
          <NativeChatMessageList
            session={session}
            isWorking={working || mood === 'working'}
            expandSignal={false}
          />
        )}
        <div data-native-chat-composer-scope={COMPOSER_SCOPE}>
          <Composer working={working || mood === 'working'} agent={agent} />
        </div>
      </AnimeMascotContext>
    </div>
  )
}

const store = { settings: { ...getDefaultSettings('/home/fixture'), uiLanguage: 'zh' as const } }
const storeOff = {
  settings: {
    ...getDefaultSettings('/home/fixture'),
    uiLanguage: 'zh' as const,
    animeMotion: 'off' as const
  }
}

export const conversation = defineFixture({ width: 1280, store, render: () => <Stage /> })
export const conversationOff = defineFixture({
  width: 1280,
  store: storeOff,
  render: () => <Stage />
})
export const working = defineFixture({ width: 1280, store, render: () => <Stage working /> })
export const emptyChat = defineFixture({ width: 1280, store, render: () => <Stage empty /> })
export const emptyChatOff = defineFixture({
  width: 1280,
  store: storeOff,
  render: () => <Stage empty />
})
export const greetingEntrance = defineFixture({
  width: 1280,
  store,
  render: () => <Stage empty greetLate />
})
export const greetingEntranceGpt = defineFixture({
  width: 1280,
  store,
  render: () => <Stage empty greetLate agent="codex" />
})
export const emptyChatGpt = defineFixture({
  width: 1280,
  store,
  render: () => <Stage empty agent="codex" />
})
export const emptyChatGrok = defineFixture({
  width: 1280,
  store,
  render: () => <Stage empty agent="grok" />
})
export const reactWorking = defineFixture({
  width: 1280,
  store,
  render: () => <Stage reaction="working" />
})
export const reactHappy = defineFixture({
  width: 1280,
  store,
  render: () => <Stage reaction="happy" />
})
export const reactOops = defineFixture({
  width: 1280,
  store,
  render: () => <Stage reaction="oops" />
})
export const reactSleepy = defineFixture({
  width: 1280,
  store,
  render: () => <Stage reaction="sleepy" />
})
export const sendBurst = defineFixture({ width: 1280, store, render: () => <Stage sends /> })
