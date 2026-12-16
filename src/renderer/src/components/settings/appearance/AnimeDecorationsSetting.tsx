import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import type { SettingsSearchEntry } from '../search/settings-search'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { useTranslate } from '@/i18n/use-translate'
import { getAnimeDecorationsEntries } from './appearance-anime-decorations-search'

export function AnimeDecorationsSetting({
  entry,
  enabled,
  deskPet,
  forceVisible,
  updateSettings
}: {
  entry: SettingsSearchEntry | undefined
  enabled: boolean
  deskPet: boolean
  forceVisible?: boolean
  updateSettings: (updates: Partial<GlobalSettings>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const title = t('settings.appearance.animeDecorations.title', 'Anime decorations')
  const description = t(
    'settings.appearance.animeDecorations.description',
    'Show anime mascots, agent avatars and animated backgrounds.'
  )
  const petEntry = getAnimeDecorationsEntries()[1]
  return (
    <>
      <SearchableSetting
        title={title}
        description={description}
        keywords={entry?.keywords ?? ['anime', 'mascot', 'avatar']}
        forceVisible={forceVisible}
      >
        <SettingsSwitchRow
          label={title}
          description={description}
          checked={enabled}
          onChange={() => updateSettings({ animeDecorations: !enabled })}
        />
      </SearchableSetting>
      {petEntry ? (
        <SearchableSetting
          title={petEntry.title}
          description={petEntry.description}
          keywords={petEntry.keywords}
          forceVisible={forceVisible}
        >
          <SettingsSwitchRow
            label={petEntry.title}
            description={
              enabled
                ? petEntry.description
                : `${petEntry.description} ${t('agShell.settings.deskPet.offByDecorations', 'Off while Anime decorations is off.')}`
            }
            checked={enabled && deskPet}
            disabled={!enabled}
            onChange={() => updateSettings({ animeDeskPet: !deskPet })}
          />
        </SearchableSetting>
      ) : null}
    </>
  )
}
