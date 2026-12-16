import { animeStarBurstFrom } from '../../../anime/anime-star-burst'

/** Finds this composer's Send button now and returns a burst from it, for the user's own send only. */
export function captureNativeChatSendBurst(draftScopeKey: string): () => void {
  const scope = document.querySelector(
    `[data-native-chat-composer-scope="${CSS.escape(draftScopeKey)}"]`
  )
  const level = scope?.closest('[data-anime-motion]')?.getAttribute('data-anime-motion')
  const button = scope?.querySelector('[data-composer-primary]')
  return () => {
    // A late acceptance (remote hosts) skips the burst if the button left with the greeting composer.
    if (button?.isConnected && level === 'lively') {
      animeStarBurstFrom(button)
    }
  }
}

export function burstNativeChatSend(draftScopeKey: string): void {
  captureNativeChatSendBurst(draftScopeKey)()
}
