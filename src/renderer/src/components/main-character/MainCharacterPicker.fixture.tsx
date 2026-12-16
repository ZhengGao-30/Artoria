import { useState } from 'react'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { defineFixture } from '../../component-fixtures/component-fixture'
import type { MainCharacterId } from '../../../../shared/settings/main-character-settings'
import { MainCharacterPicker } from './MainCharacterPicker'

function Picker({
  initial,
  size
}: {
  initial: MainCharacterId
  size?: 'default' | 'compact'
}): React.JSX.Element {
  const [value, setValue] = useState<MainCharacterId>(initial)
  return (
    <MainCharacterPicker label="Main character" value={value} onChange={setValue} size={size} />
  )
}

export const artoria = defineFixture({
  width: 600,
  render: () => <Picker initial="artoria" />
})

export const claude = defineFixture({
  width: 600,
  store: { settings: { ...getDefaultSettings('/tmp'), mainCharacter: 'claude' } },
  render: () => <Picker initial="claude" />
})

export const compact = defineFixture({
  width: 480,
  render: () => <Picker initial="artoria" size="compact" />
})

export const decorationsOff = defineFixture({
  width: 600,
  store: { settings: { ...getDefaultSettings('/tmp'), animeDecorations: false } },
  render: () => <Picker initial="deepseek" />
})
