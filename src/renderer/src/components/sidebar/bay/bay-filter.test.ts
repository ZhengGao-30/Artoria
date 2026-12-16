import { describe, expect, it } from 'vitest'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { activeBay, reposForBay, reposForMode } from './bay-filter'

const repo = (id: string): Repo => ({ id }) as Repo

describe('reposForBay', () => {
  it('hides only projects bound to the other built-in bay; unbound and custom-mode projects never disappear', () => {
    const repos = [repo('lab'), repo('forge'), repo('loose'), repo('custom')]
    const bindings = { lab: 'research', forge: 'engineering', custom: 'my-mode' }
    expect(reposForBay(repos, bindings, activeBay('research')).map((r) => r.id)).toEqual([
      'lab',
      'loose',
      'custom'
    ])
    expect(reposForBay(repos, bindings, activeBay('engineering')).map((r) => r.id)).toEqual([
      'forge',
      'loose',
      'custom'
    ])
    // A custom active mode is no bay: everything shows.
    expect(reposForBay(repos, bindings, activeBay('my-mode'))).toBe(repos)
  })
})

describe('reposForMode', () => {
  it('shows a custom mode its own and unbound projects; a deleted mode binding counts as unbound', () => {
    const all = ['lab', 'forge', 'mine', 'theirs', 'orphan', 'loose'].map(repo)
    const bindings = {
      lab: 'research',
      forge: 'engineering',
      mine: 'my-mode',
      theirs: 'other-mode',
      orphan: 'deleted-mode'
    }
    const known = new Set(['research', 'engineering', 'my-mode', 'other-mode'])
    expect(reposForMode(all, bindings, 'my-mode', known).map((r) => r.id)).toEqual([
      'mine',
      'orphan',
      'loose'
    ])
    // Built-in bays keep their rule: only the other bay's projects leave.
    expect(reposForMode(all, bindings, 'research', known).map((r) => r.id)).toEqual([
      'lab',
      'mine',
      'theirs',
      'orphan',
      'loose'
    ])
    // An unknown active id never hides a project.
    expect(reposForMode(all, bindings, 'gone', known)).toBe(all)
  })
})
