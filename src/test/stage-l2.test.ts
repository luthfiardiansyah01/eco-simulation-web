import { describe, expect, it } from 'vitest'
import {
  L2_ACTIONS,
  applyL2,
  endSeason,
  habitat,
  isL2Won,
  l2Blocked,
  seasonReport,
  startL2,
  type Block,
  type L2Action,
  type L2Level,
  type L2State,
} from '@/lib/gameplay/stage-l2'

const play = (level: L2Level, logged: Block, ...plan: L2Action[][]): L2State =>
  plan.reduce((state, season) => endSeason(season.reduce(applyL2, state)), startL2(level, logged))

/** Every distinct plan the rules allow, ignoring the order inside a season. */
function allPlans(level: L2Level): L2State[] {
  const seasons = (state: L2State, from = 0): L2State[] => [
    state,
    ...L2_ACTIONS.slice(from).flatMap((action, offset) => {
      const next = applyL2(state, action)
      return next === state ? [] : seasons(next, from + offset + 1)
    }),
  ]
  return seasons(startL2(level, 1)).flatMap((first) => seasons(endSeason(first)).map(endSeason))
}

describe('level 2 rules', () => {
  it('rewards mapping, guarding the planting and giving residents another living', () => {
    const state = play('sulit', 2, ['drone', 'patroli2', 'asli'], ['patroli2', 'usaha'])

    expect(habitat(state)).toBe(95)
    expect(isL2Won(state)).toBe(true)
  })

  it('loses the seedlings when the patrol is in the wrong block', () => {
    const planted = ['patroli1', 'asli'].reduce(
      (state, action) => applyL2(state, action as L2Action),
      startL2('normal', 3)
    )
    const after = endSeason(planted)

    expect(after.forest).toBe('bare')
    expect(seasonReport(planted, after)).toEqual([
      { text: 'Patrolimu ada di blok yang salah. Pembalakan terjadi di {block}.', block: 3 },
      { text: 'Bibit yang tidak dijaga ikut ditebang.' },
    ])
  })

  it('still needs a patrol while the livelihood work takes hold', () => {
    const state = play('mudah', 1, ['patroli1', 'asli'], ['usaha'])

    expect(state.forest).toBe('bare')
  })

  it('does not count quick-growing trees as habitat', () => {
    const state = play('mudah', 1, ['patroli1', 'cepat', 'usaha'], [])

    expect(state.forest).toBe('cepat')
    expect(isL2Won(state)).toBe(false)
  })

  it('has one patrol team and refuses what cannot be paid', () => {
    const state = applyL2(applyL2(startL2('sulit', 1), 'patroli1'), 'asli')

    expect(l2Blocked(state, 'patroli2')).toBe('done')
    expect(l2Blocked(state, 'usaha')).toBe('coins')
  })

  it('can be won on every difficulty, only with early native trees and a patrol', () => {
    const counts = (['mudah', 'normal', 'sulit'] as const).map((level) => {
      const plans = allPlans(level)
      const wins = plans.filter(isL2Won)

      expect(wins.length).toBeGreaterThan(0)
      for (const win of wins) {
        expect(win.history[0]).toContain('asli')
        expect(win.history[0]).toContain('patroli1')
        expect(win.history.flat()).toContain('usaha')
      }
      return { level, wins: wins.length, plans: plans.length }
    })

    expect(counts[0].wins).toBeGreaterThan(counts[2].wins)
    console.log(counts.map((c) => `${c.level}: ${c.wins}/${c.plans}`).join(' | '))
  })
})
