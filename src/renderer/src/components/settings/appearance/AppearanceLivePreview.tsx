import type React from 'react'
import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowUp, Store } from 'lucide-react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import {
  ANIME_EXPRESSIONS,
  animeExpressionUrl,
  type AnimeExpression
} from '@/assets/anime/anime-expressions'
import { useAnimeDecorations } from '@/components/anime/use-anime-decorations'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { requestPluginBrowse } from '@/store/plugins/navigation/plugin-preview-request'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '../../ui/button'
import { Switch } from '../../ui/switch'
import { useAppStore } from '@/store/index'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../shared/agent-modes/agent-mode-ids'
import { animeAssetUrl } from '@/assets/anime/anime-assets'
import { mainCharacterArt, useMainCharacter } from '@/components/main-character/main-characters'

/** The 外观 page's right column: the main character's console in the live tokens, the agents' moods, and more themes. */
export function AppearanceLivePreview({
  theme,
  systemPrefersDark
}: {
  theme: GlobalSettings['theme']
  systemPrefersDark: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const decorations = useAnimeDecorations()
  const motionLevel = useAnimeMotion()
  const [mood, setMood] = useState<AnimeExpression>('working')
  const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark)
  const moodLabels: Record<AnimeExpression, string> = {
    working: t('artoria.wp4.preview.mood.working', 'Working'),
    happy: t('artoria.wp4.preview.mood.happy', 'Done'),
    oops: t('artoria.wp4.preview.mood.oops', 'Error'),
    sleepy: t('artoria.wp4.preview.mood.sleepy', 'Idle')
  }
  const character = mainCharacterArt(useMainCharacter())
  // Artoria has no mood sprites yet, so her preview shows no mood row rather than another agent's.
  const showMoods = decorations && character.id !== 'artoria'
  const moodsTitle = t('artoria.c1.preview.agentMoods', '{{agent}} moods', {
    agent: character.name
  })
  const activeModeId = useAppStore((s) => s.settings?.agentModes?.activeModeId)
  const bayLabel =
    activeModeId === ENGINEERING_MODE_ID
      ? t('artoria.wp4.bay.engineering', 'Engineering bay')
      : activeModeId === undefined || activeModeId === RESEARCH_MODE_ID
        ? t('artoria.wp4.bay.research', 'Research bay')
        : t('artoria.r4a.preview.customBay', 'Custom bay')
  return (
    <>
      <section
        className="art-settings-card"
        aria-label={t('artoria.wp4.preview.live', 'Live preview')}
      >
        <header>
          <h3>{t('artoria.g1.preview.title', 'Preview')}</h3>
          <span>
            {dark ? t('artoria.wp4.theme.night', 'Night') : t('artoria.wp4.theme.dawn', 'Dawn')} ·{' '}
            {character.name}
          </span>
        </header>
        {/* Painted with the live tokens, so it is the app as it will look. */}
        <div aria-hidden data-art-live-preview="" data-agent={character.id}>
          <span className="art-chip" data-part="bay">
            {bayLabel}
          </span>
          <div data-part="turn">
            {decorations ? (
              <img data-part="avatar" src={animeAssetUrl(character.avatar)} alt="" />
            ) : (
              <span data-part="avatar" />
            )}
            <div className="min-w-0">
              <b>{character.name}</b>
              <p>{t('artoria.wp4.preview.bubble', 'Which experiment tonight?')}</p>
            </div>
          </div>
          <div data-part="console">
            <span>
              {t('astralChat.console.talkTo', 'Talk to {{agent}}', { agent: character.name })}
            </span>
            <span className="art-cta" data-part="send">
              <ArrowUp className="size-3" strokeWidth={2.5} />
            </span>
          </div>
          <div data-part="controls">
            <Switch checked tabIndex={-1} />
            <span>
              {t('artoria.c1.preview.accentControls', 'Switches and focus use her colour')}
            </span>
          </div>
        </div>
      </section>

      {showMoods ? (
        <section className="art-settings-card" aria-label={moodsTitle}>
          <header>
            <h3>{moodsTitle}</h3>
            <span>{t('artoria.wp4.preview.hover', 'Hover to try')}</span>
          </header>
          <div data-art-moods="">
            {ANIME_EXPRESSIONS.map((expression) => {
              const url = animeExpressionUrl(character.avatar, expression)
              const active = mood === expression
              return (
                <div
                  key={expression}
                  data-active={active ? '' : undefined}
                  onPointerEnter={() => setMood(expression)}
                >
                  {url ? (
                    <motion.img
                      src={url}
                      alt=""
                      draggable={false}
                      animate={active && motionLevel !== 'off' ? { y: [0, -3, 0] } : { y: 0 }}
                      transition={
                        motionLevel === 'lively'
                          ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                          : { duration: 0.3 }
                      }
                    />
                  ) : null}
                  <span>{moodLabels[expression]}</span>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {isWebClientLocation() ? null : (
        <section className="art-settings-card flex items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-art-tx-1">
              {t('artoria.wp4.preview.moreThemes', 'Want more themes?')}
            </p>
            <p className="text-[12px] text-art-tx-3">
              {t('artoria.wp4.preview.moreThemesHint', 'Browse community themes in Plugins')}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => requestPluginBrowse('themes')}>
            <Store />
            {t('auto.components.settings.AppearanceThemeControl.browseThemes', 'Browse themes')}
          </Button>
        </section>
      )}
    </>
  )
}
