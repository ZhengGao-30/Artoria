import { getTerminalTabOwnerWorktreeId } from '@/store/terminals/ownership/terminal-tab-owner-index'
import { BotChatRoom } from '../bots/use-bot-chat-composer-room'
import { NativeChatSessionGate } from './host-access/NativeChatSessionGate'
import { NativeChatStructuredSession } from './NativeChatStructuredSession'
import { NativeChatResolvedView } from './NativeChatResolvedView'
import { useNativeChatStatusEntry } from './session/status/use-native-chat-status-entry'
import type { NativeChatViewProps } from './native-chat-view-types'
import { NativeChatPaneFileDropSurface } from './attachments/intake/NativeChatPaneFileDropSurface'
import { NativeChatTabTranscriptScope } from './native-chat-transcript-scope'
import { NativeChatWorkersProvider } from './native-chat-workers-context'
import {
  NativeChatMascotStatusContext,
  NativeChatOwnerContext,
  NativeChatStageAgentContext
} from './native-chat-stage-agent'
import { useContext, useMemo } from 'react'
import { useAppStore } from '@/store'
import { NativeChatViewTabContext } from './pane/ownership/native-chat-view-memory'
import { chatPaneKey } from '../../../../shared/agent-session/view/chat-pane-address'
import { useStructuredAgentSessionHostExecution } from './session/status/structured-agent-session-status-hooks'

export type { NativeChatViewProps } from './native-chat-view-types'

/** The stage shows the agent the host is running now, which a handoff can change mid-chat. */
function NativeChatStructuredStage({
  sessionId,
  target,
  agent,
  children
}: Extract<NativeChatViewProps, { mode: 'structured' }> & {
  children: React.ReactNode
}): React.JSX.Element {
  const hostAgent = useStructuredAgentSessionHostExecution(sessionId, target).agent
  return (
    <NativeChatStageAgentContext value={hostAgent ?? agent}>{children}</NativeChatStageAgentContext>
  )
}

/** A structured chat's host names its workspace; a terminal chat's is the one holding its tab. */
function useNativeChatOwnerWorktree(props: NativeChatViewProps): string | null {
  const viewTab = useContext(NativeChatViewTabContext)
  const terminalTabId = props.mode === 'structured' ? null : props.terminalTabId
  // One id, not the tab map: title batches replace the map constantly while agents run.
  const terminalOwner = useAppStore((s) =>
    terminalTabId ? getTerminalTabOwnerWorktreeId(s.tabsByWorktree, terminalTabId) : null
  )
  return props.mode === 'structured' ? (viewTab?.worktreeId ?? null) : terminalOwner
}

export default function NativeChatView(props: NativeChatViewProps): React.JSX.Element {
  const ownerWorktreeId = useNativeChatOwnerWorktree(props)
  const owner = useMemo(() => ({ worktreeId: ownerWorktreeId }), [ownerWorktreeId])
  return (
    <NativeChatPaneFileDropSurface className="relative flex h-full min-h-0 min-w-0 w-full">
      <NativeChatOwnerContext value={owner}>
        {props.mode === 'structured' ? (
          <NativeChatTabTranscriptScope
            tabId={props.tabId}
            isVisible={props.isVisible}
            sessionId={props.sessionId}
            target={props.target}
          >
            <NativeChatWorkersProvider
              target={props.target}
              sessionId={props.sessionId}
              visible={props.isVisible}
            >
              <BotChatRoom tabId={props.tabId} sessionId={props.sessionId}>
                <NativeChatStructuredStage {...props}>
                  <NativeChatMascotStatusContext
                    value={{ paneKey: chatPaneKey(props.sessionId), conversation: props.sessionId }}
                  >
                    <NativeChatStructuredSession {...props} />
                  </NativeChatMascotStatusContext>
                </NativeChatStructuredStage>
              </BotChatRoom>
            </NativeChatWorkersProvider>
          </NativeChatTabTranscriptScope>
        ) : (
          <NativeChatBridgeView {...props} />
        )}
      </NativeChatOwnerContext>
    </NativeChatPaneFileDropSurface>
  )
}

function NativeChatBridgeView({
  terminalTabId,
  isVisible,
  isFocusedGroup,
  paneKey: preferredPaneKey,
  targetPtyId = null,
  launchAgent,
  resolvedAgent,
  ownsTabWideLaunchDraft,
  onSwitchToTerminal,
  readTerminalDraft,
  contextMenuActions
}: Exclude<NativeChatViewProps, { mode: 'structured' }>): React.JSX.Element {
  const { entry: agentStatusEntry, paneKey } = useNativeChatStatusEntry(
    terminalTabId,
    preferredPaneKey
  )
  return (
    <NativeChatSessionGate
      paneKey={paneKey}
      launchAgent={launchAgent}
      resolvedAgent={resolvedAgent}
      agentStatusEntry={agentStatusEntry}
      ptyId={targetPtyId}
    >
      {(resolution) => (
        <NativeChatTabTranscriptScope
          sessionId={resolution.sessionId}
          tabId={terminalTabId}
          isVisible={isVisible}
        >
          <NativeChatResolvedView
            paneKey={resolution.paneKey}
            agent={resolution.agent}
            sessionId={resolution.sessionId}
            transcriptPath={resolution.transcriptPath}
            isVisible={isVisible}
            isFocusedGroup={isFocusedGroup}
            targetPtyId={targetPtyId}
            terminalTabId={terminalTabId}
            ownsTabWideLaunchDraft={ownsTabWideLaunchDraft}
            onSwitchToTerminal={onSwitchToTerminal}
            readTerminalDraft={readTerminalDraft}
            contextMenuActions={contextMenuActions}
          />
        </NativeChatTabTranscriptScope>
      )}
    </NativeChatSessionGate>
  )
}
