import type React from 'react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { normalizeMainCharacter } from '../../../../../shared/settings/main-character-settings'
import { MainCharacterPicker } from '@/components/main-character/MainCharacterPicker'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import {
  APPEARANCE_MAIN_CHARACTER_SETTING_ID,
  getAppearanceMainCharacterEntries
} from './appearance-main-character-search'

/** 主角色, right under the theme tiles: the app's face and its one accent. */
export function AppearanceMainCharacterRow({
  settings,
  updateSettings,
  forceVisiblePrimary = false
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  forceVisiblePrimary?: boolean
}): React.JSX.Element {
  const [entry] = getAppearanceMainCharacterEntries()
  return (
    <SearchableSetting
      id={APPEARANCE_MAIN_CHARACTER_SETTING_ID}
      title={entry.title}
      description={entry.description}
      keywords={entry.keywords}
      forceVisible={forceVisiblePrimary}
    >
      <SettingsRow
        label={entry.title}
        description={entry.description}
        alignTop
        control={
          <MainCharacterPicker
            label={entry.title}
            value={normalizeMainCharacter(settings.mainCharacter)}
            onChange={(mainCharacter) => updateSettings({ mainCharacter })}
          />
        }
      />
    </SearchableSetting>
  )
}
