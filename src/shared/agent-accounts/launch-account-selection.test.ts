import { describe, expect, it } from 'vitest'
import { selectAccountForLaunch, type LaunchAccountCandidate } from './launch-account-selection'

const NOW = 1_000_000_000

function account(
  id: string,
  sessionUsedPercent: number | null,
  weeklyUsedPercent: number | null,
  extra: Partial<LaunchAccountCandidate> = {}
): LaunchAccountCandidate {
  return {
    id,
    email: `${id}@example.com`,
    usage: { sessionUsedPercent, weeklyUsedPercent, updatedAt: NOW - 60_000 },
    inFlight: 0,
    ...extra
  }
}

function pick(candidates: LaunchAccountCandidate[]): string | null {
  const result = selectAccountForLaunch({ candidates, autoDispatch: true, now: NOW })
  return result.kind === 'account' ? result.accountId : null
}

describe('selectAccountForLaunch', () => {
  it('picks the most headroom, skips limited accounts, and spreads concurrent launches', () => {
    // Readings can lag a limit (e.g. a cooldown from a hit cap), so the flag alone must exclude it.
    const limited = account('a', 0, 0, { unusable: 'limited' })
    const roomy = account('b', 10, 20)
    const busy = account('c', 30, 20)
    expect(pick([limited, roomy, busy])).toBe('b')

    // A nearly spent week caps a fresh 5h window.
    expect(pick([account('b', 0, 97), busy])).toBe('c')

    // An account with a launch already running waits its turn, so the next one goes to c.
    const inFlight = new Map<string, number>()
    const picks: string[] = []
    for (let launch = 0; launch < 4; launch++) {
      const id = pick(
        [limited, roomy, busy].map((c) => ({ ...c, inFlight: inFlight.get(c.id) ?? 0 }))
      )
      expect(id).not.toBeNull()
      picks.push(id!)
      inFlight.set(id!, (inFlight.get(id!) ?? 0) + 1)
    }
    expect(picks).not.toContain('a')
    expect(new Set(picks)).toEqual(new Set(['b', 'c']))
  })

  it('gives four concurrent launches four different accounts, most headroom first', () => {
    const saved = [
      account('acct-1', 46, 10),
      account('acct-2', 0, 0),
      account('acct-3', 13, 5),
      account('acct-4', 0, 0)
    ]
    const inFlight = new Map<string, number>()
    const launch = (): string => {
      const id = pick(saved.map((c) => ({ ...c, inFlight: inFlight.get(c.id) ?? 0 })))
      expect(id).not.toBeNull()
      inFlight.set(id!, (inFlight.get(id!) ?? 0) + 1)
      return id!
    }
    expect([launch(), launch(), launch(), launch()]).toEqual([
      'acct-2',
      'acct-4',
      'acct-3',
      'acct-1'
    ])
    // A fifth launch doubles up on the roomiest account again.
    expect(launch()).toBe('acct-2')
  })

  it('doubles up on a healthy account before using one that is nearly spent', () => {
    expect(pick([account('spent', 95, 10), account('healthy', 40, 10, { inFlight: 2 })])).toBe(
      'healthy'
    )
  })

  it('refuses an --account email that names several saved accounts', () => {
    const personal = account('personal', 0, 0, { email: 'me@school.edu' })
    const edu = account('edu', 0, 0, { email: 'me@school.edu' })
    const byEmail = selectAccountForLaunch({
      candidates: [personal, edu],
      requested: 'Me@School.edu',
      autoDispatch: true,
      now: NOW
    })
    expect(byEmail.kind).toBe('refused')
    const byId = selectAccountForLaunch({
      candidates: [personal, edu],
      requested: 'edu',
      autoDispatch: true,
      now: NOW
    })
    expect(byId).toMatchObject({ kind: 'account', accountId: 'edu' })
  })
})
