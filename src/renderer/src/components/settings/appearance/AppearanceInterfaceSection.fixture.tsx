import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { AppearanceTypeRows } from './AppearanceInterfaceSection'

const settings = getDefaultSettings('/home/fixture')

export const languageMenu = defineFixture({
  width: 800,
  render: () => (
    <SettingsGroup>
      <AppearanceTypeRows settings={settings} updateSettings={() => {}} fontSuggestions={[]} />
    </SettingsGroup>
  ),
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('button[aria-label="Language"]')?.click()
  }
})
