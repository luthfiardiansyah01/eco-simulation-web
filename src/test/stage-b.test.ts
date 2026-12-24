import { describe, expect, it } from 'vitest'
import {
  STAGE_B_ACTIONS,
  applyAction,
  isFinished,
  isWon,
  rain,
  rainReport,
  startState,
  waterQuality,
  type StageBAction,
  type StageBLevel,
  type StageBState,
} from '@/lib/gameplay/stage-b'

/** Every distinct plan the rules allow, ignoring the order inside a round. */
function allPlans(level: StageBLevel): StageBState[] {
  const rounds = (state: StageBState, from = 0): StageBState[] => [
    state,
    ...STAGE_B_ACTIONS.slice(from).flatMap((action, offset) => {
      const next = applyAction(state, action)
      return next === state ? [] : rounds(next, from + offset + 1)
    }),
  ]
  return rounds(startState(level)).flatMap((first) => rounds(rain(first)).map(rain))
}

function play(level: StageBLevel, ...plan: StageBAction[][]): StageBState {
  return plan.reduce((state, actions) => rain(actions.reduce(applyAction, state)), startState(level))
}

describe('stage B level 1 prototype rules', () => {
  it('rewards treating the sources, with trees planted early enough to root', () => {
    const state = play('normal', ['tanam', 'edukasi'], ['angkut', 'ipal'])

    expect(isFinished(state)).toBe(true)
    expect(waterQuality(state)).toBe(95)
    expect(isWon(state)).toBe(true)
  })

  it('brings rubbish back when residents were not educated', () => {
    const cleaned = applyAction(startState('normal'), 'angkut')
    const after = rain(cleaned)

    expect(cleaned.waste).toBe(false)
    expect(after.waste).toBe(true)
    expect(rainReport(cleaned, after)[0]).toContain('Sampah kembali lagi')
  })

  it('gives young trees no grip until the second rain', () => {
    const first = rain(applyAction(startState('normal'), 'tanam'))

    expect(first.erosion).toBe(true)
    expect(rain(first).erosion).toBe(false)
    expect(play('normal', [], ['tanam']).erosion).toBe(true)
  })

  it('refuses actions that are unaffordable or already done', () => {
    const state = applyAction(applyAction(startState('normal'), 'ipal'), 'tanam')

    expect(state.coins).toBe(0)
    expect(applyAction(state, 'angkut')).toBe(state)
    expect(applyAction(rain(state), 'tanam').coins).toBe(5)
  })

  it('stays winnable on every difficulty, only when trees go in first', () => {
    const share = (level: StageBLevel) => {
      const plans = allPlans(level)
      const wins = plans.filter(isWon)

      expect(wins.length).toBeGreaterThan(0)
      expect(wins.every((plan) => plan.history[0].includes('tanam'))).toBe(true)
      return wins.length / plans.length
    }

    expect(share('mudah')).toBeGreaterThan(share('normal'))
    expect(share('normal')).toBeGreaterThanOrEqual(share('sulit'))
    console.log(
      (['mudah', 'normal', 'sulit'] as const)
        .map((level) => `${level}: ${allPlans(level).filter(isWon).length}/${allPlans(level).length}`)
        .join(' | ')
    )
  })
})
