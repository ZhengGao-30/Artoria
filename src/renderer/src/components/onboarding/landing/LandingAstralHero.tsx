import { useRef } from 'react'
import { DomeWindow } from '@/components/anime/DomeWindow'
import { useAnimeMotion } from '@/components/anime/use-anime-motion'
import { useAnimeParallax } from '@/components/anime/use-anime-parallax'
import { mainCharacterArt, useMainCharacter } from '@/components/main-character/main-characters'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'

/** The main character (设置 › 外观 › 主角色) in the dome window, with the agent team's live count on its
 *  sill: the landing's one character. Artoria plays her portrait loop; the others stand as bust cutouts. */
export function LandingAstralHero(): React.JSX.Element {
  const t = useTranslate()
  const motionLevel = useAnimeMotion()
  const depth = useRef<HTMLDivElement>(null)
  useAnimeParallax(depth, motionLevel === 'lively', { x: 4, y: 3 })
  const working = useAppStore(
    (s) =>
      Array.from(s.agentStatusByPaneKey?.values() ?? []).filter(
        (entry) => entry.state === 'working'
      ).length
  )
  const character = mainCharacterArt(useMainCharacter())
  return (
    <div className="landing-hero landing-rise" style={{ animationDelay: '120ms' }}>
      <div className="landing-hero-depth-host">
        <div ref={depth} className="landing-hero-depth">
          <DomeWindow
            art={character.portrait}
            artVideo={character.portraitVideo}
            agentKey={character.agentKey}
            width={260}
            height={380}
            artWidth={character.cutout ? 390 : 330}
            artOffset={character.cutout ? 10 : 0}
            mood="neutral"
            className="landing-dome"
            plate={
              <>
                <span className="min-w-0">
                  <b className="landing-plate-name">{character.name}</b>
                  <small className="landing-plate-sub">
                    {t('astralChat.landing.plateSub', 'Agent team · {{count}} at work', {
                      count: working
                    })}
                  </small>
                </span>
                <span className="landing-plate-state">
                  <i aria-hidden />
                  {t('astralChat.landing.plateState', 'On watch')}
                </span>
              </>
            }
          />
        </div>
      </div>
    </div>
  )
}
