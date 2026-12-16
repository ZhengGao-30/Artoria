import './desk-pet.css'
import { glassSurfaceClass } from '@/components/ui/glass-surface'
import { cn } from '@/lib/class-names'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { DeskPetOverview } from './DeskPetOverview'
import type { DeskPetRow } from './desk-pet-team'

function row(partial: Partial<DeskPetRow> & Pick<DeskPetRow, 'paneKey' | 'state'>): DeskPetRow {
  return {
    tabId: 'tab-1',
    worktreeId: 'repo-1::/demo/workspace',
    executionHostId: 'local',
    agentType: 'claude',
    agentName: 'Claude',
    knight: 'claude',
    step: null,
    workspaceName: 'Demo workspace',
    projectName: 'demo-project',
    bay: null,
    ...partial
  }
}

const ROWS: DeskPetRow[] = [
  row({
    paneKey: 'a',
    state: 'failed',
    agentType: 'grok',
    agentName: 'Grok',
    knight: 'grok',
    bay: 'engineering',
    workspaceName: 'Shader cache fix',
    projectName: 'render-lab',
    step: 'Run the GPU benchmark suite'
  }),
  row({
    paneKey: 'b',
    state: 'waiting',
    agentType: 'kimi',
    agentName: 'Kimi',
    knight: 'kimi',
    bay: 'research',
    workspaceName: 'Related work',
    projectName: 'paper-draft',
    step: 'Which venue should the related-work section target?'
  }),
  row({
    paneKey: 'c',
    state: 'working',
    agentType: 'gemini',
    agentName: 'Gemini',
    knight: 'gemini',
    bay: 'research',
    workspaceName: 'Reading list sweep',
    projectName: 'paper-draft',
    step: 'Survey recent diffusion distillation papers and summarise the key results'
  }),
  row({
    paneKey: 'd',
    state: 'working',
    bay: 'engineering',
    workspaceName: 'Settings layout',
    projectName: 'artoria-app',
    step: 'Rework the appearance pane'
  }),
  row({
    paneKey: 'e',
    state: 'working',
    bay: 'engineering',
    workspaceName: 'Release notes',
    projectName: 'artoria-app',
    step: 'Draft the changelog'
  }),
  row({
    paneKey: 'g',
    state: 'interrupted',
    agentType: 'deepseek',
    agentName: 'DeepSeek',
    knight: 'deepseek',
    bay: 'other',
    workspaceName: 'Grant outline',
    projectName: 'lab-admin',
    step: 'Outline the budget section'
  }),
  row({
    paneKey: 'f',
    state: 'done',
    agentType: 'codex',
    agentName: 'Codex',
    knight: 'gpt',
    bay: null,
    workspaceName: 'Scratch folder',
    projectName: 'Notes',
    step: 'Tidy the meeting notes'
  })
]

function Surface({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="p-4">
      <div className={cn('w-80 overflow-hidden rounded-lg', glassSurfaceClass('float'))}>
        {children}
      </div>
    </div>
  )
}

export const team = defineFixture({
  width: 380,
  render: () => (
    <Surface>
      <DeskPetOverview
        rows={ROWS}
        standby={[]}
        docked={false}
        onOpenRow={() => {}}
        onDock={() => {}}
      />
    </Surface>
  )
})

export const endings = defineFixture({
  width: 380,
  render: () => (
    <Surface>
      <DeskPetOverview
        rows={ROWS.filter((candidate) => ['a', 'g', 'f'].includes(candidate.paneKey))}
        standby={['claude', 'gemini', 'kimi']}
        docked
        onOpenRow={() => {}}
        onDock={() => {}}
      />
    </Surface>
  )
})

export const empty = defineFixture({
  width: 380,
  render: () => (
    <Surface>
      <DeskPetOverview
        rows={[]}
        standby={['claude', 'gpt', 'gemini', 'grok', 'deepseek', 'kimi']}
        docked
        onOpenRow={() => {}}
        onDock={() => {}}
      />
    </Surface>
  )
})
