import './desk-pet.css'
import { DESK_PET_MOODS, type DeskPetMood } from '@/assets/anime/anime-pet-sprites'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { DESK_PET_HEIGHT, DeskPetFigure } from './DeskPetFigure'

function SidebarFoot({
  line,
  mood = 'working',
  width = 260
}: {
  line: string | null
  mood?: DeskPetMood
  width?: number
}): React.JSX.Element {
  return (
    <div
      className="flex flex-col rounded-lg border border-art-line bg-art-panel-solid"
      style={{ width }}
    >
      <div className="space-y-1 p-2">
        {['Reading list sweep', 'Shader cache fix'].map((name) => (
          <div key={name} className="rounded-md px-2 py-1.5 text-[13px] text-art-tx-2">
            {name}
          </div>
        ))}
      </div>
      <div className="desk-pet-dock" style={{ height: DESK_PET_HEIGHT + 4 }}>
        <div className="desk-pet-anchor">
          <DeskPetFigure mood={mood} line={line} label="Artoria" bubbleSide="right" />
        </div>
      </div>
      <div className="mx-2 border-t border-art-line px-1.5 pt-2 pb-2.5 text-xs text-art-tx-3">
        Agents · 2 working · 4 standing by
      </div>
    </div>
  )
}

export const docked = defineFixture({
  width: 300,
  render: () => <SidebarFoot line="Gemini: survey recent diffusion papers…" />
})

export const dockedNarrow = defineFixture({
  width: 260,
  render: () => (
    <SidebarFoot
      width={220}
      line="Kimi and 3 others are waiting for your reply. Gemini: survey recent diffusion distillation papers"
    />
  )
})

export const dockedSleepy = defineFixture({
  width: 300,
  render: () => <SidebarFoot mood="sleepy" line="Everyone is standing by." />
})

export const dockedQuiet = defineFixture({
  width: 300,
  render: () => <SidebarFoot line={null} />
})

export const moods = defineFixture({
  width: 560,
  render: () => (
    <div className="flex items-end gap-6 p-4">
      {DESK_PET_MOODS.map((mood) => (
        <div key={mood} className="flex flex-col items-center gap-2 text-xs text-art-tx-3">
          <DeskPetFigure mood={mood} line={null} label={mood} bubbleSide="right" />
          {mood}
        </div>
      ))}
    </div>
  )
})

export const floatingLeftBubble = defineFixture({
  width: 420,
  render: () => (
    <div className="flex justify-end p-6 pt-4">
      <DeskPetFigure
        mood="oops"
        line="Claude got stuck. Click me to see."
        label="Artoria"
        bubbleSide="left"
      />
    </div>
  )
})
