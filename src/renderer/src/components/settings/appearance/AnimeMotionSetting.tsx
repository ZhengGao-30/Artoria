import type React from 'react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import {
  normalizeAnimeMotionLevel,
  type AnimeMotionLevel
} from '../../../../../shared/settings/anime-motion-settings'
import { useTranslate } from '@/i18n/use-translate'
import { useMediaQuery } from '@/hooks/use-media-query'
import { usePrefersReducedMotion } from '@/components/anime/use-anime-motion'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsRow, SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { SettingsSegmentedControl } from '../form-controls/SettingsSegmentedControl'
import { getAnimeMotionEntries } from './appearance-anime-motion-search'

/**
 * Motion level (off / subtle / lively) with a live preview, and the ambient toggle. Both follow the effective state:
 * Anime decorations off or the OS reduced-motion preference stop all motion, and Reduce visual effects (or reduced
 * transparency) stops the petals; a short note says which override is in force.
 */
export function AnimeMotionSetting({
  settings,
  forceVisible,
  updateSettings
}: {
  settings: GlobalSettings
  forceVisible?: boolean
  updateSettings: (updates: Partial<GlobalSettings>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [motionEntry, ambientEntry, soundEntry] = getAnimeMotionEntries()
  const reducedMotion = usePrefersReducedMotion()
  const reducedTransparency = useMediaQuery('(prefers-reduced-transparency: reduce)')
  const decorations = settings.animeDecorations !== false
  const level = normalizeAnimeMotionLevel(settings.animeMotion)
  const motionBlocked = !decorations
    ? t('agShell.settings.animeMotion.offByDecorations', 'Off while Anime decorations is off.')
    : reducedMotion
      ? t(
          'agShell.settings.animeMotion.offByReducedMotion',
          'Off because your system asks for reduced motion.'
        )
      : null
  const effective = motionBlocked ? 'off' : level
  const ambientBlocked =
    motionBlocked ??
    (settings.reduceVisualEffects === true || reducedTransparency
      ? t(
          'agShell.settings.animeAmbient.offByReduceEffects',
          'Off while Reduce visual effects is on.'
        )
      : effective !== 'lively'
        ? t('agShell.settings.animeAmbient.livelyOnly', 'Available at Lively motion.')
        : null)
  const ambientAvailable = ambientBlocked === null
  const soundBlocked =
    motionBlocked ??
    (effective === 'off'
      ? t('agShell.settings.launchSound.offByMotion', 'Plays only with the launch animation.')
      : null)
  return (
    <>
      <SearchableSetting
        title={motionEntry.title}
        description={motionEntry.description}
        keywords={motionEntry.keywords}
        forceVisible={forceVisible}
      >
        <SettingsRow
          label={motionEntry.title}
          description={
            motionBlocked ? `${motionEntry.description} ${motionBlocked}` : motionEntry.description
          }
          control={
            <SettingsSegmentedControl<AnimeMotionLevel>
              value={level}
              onChange={(value) => updateSettings({ animeMotion: value })}
              ariaLabel={motionEntry.title}
              options={[
                { value: 'off', label: t('agShell.settings.animeMotion.off', 'Off') },
                { value: 'subtle', label: t('agShell.settings.animeMotion.subtle', 'Subtle') },
                { value: 'lively', label: t('agShell.settings.animeMotion.lively', 'Lively') }
              ]}
            />
          }
        />
      </SearchableSetting>
      <SearchableSetting
        title={ambientEntry.title}
        description={ambientEntry.description}
        keywords={ambientEntry.keywords}
        forceVisible={forceVisible}
      >
        <SettingsSwitchRow
          label={ambientEntry.title}
          description={
            ambientBlocked
              ? `${ambientEntry.description} ${ambientBlocked}`
              : ambientEntry.description
          }
          checked={ambientAvailable && settings.animeAmbient !== false}
          disabled={!ambientAvailable}
          onChange={() => updateSettings({ animeAmbient: settings.animeAmbient === false })}
        />
      </SearchableSetting>
      <SearchableSetting
        title={soundEntry.title}
        description={soundEntry.description}
        keywords={soundEntry.keywords}
        forceVisible={forceVisible}
      >
        <SettingsSwitchRow
          label={soundEntry.title}
          description={
            soundBlocked ? `${soundEntry.description} ${soundBlocked}` : soundEntry.description
          }
          checked={soundBlocked === null && settings.launchSound !== false}
          disabled={soundBlocked !== null}
          onChange={() => updateSettings({ launchSound: settings.launchSound === false })}
        />
      </SearchableSetting>
    </>
  )
}
