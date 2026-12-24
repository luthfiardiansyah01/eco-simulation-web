import { describe, expect, it } from 'vitest'
import { applyAction } from '@/lib/gameplay/actions'
import { DIFFICULTY_ORDER, getStartingStatus } from '@/lib/gameplay/difficulty'
import { isActionRelevant, nextStep, openHotspots } from '@/lib/gameplay/guidance'
import { isObjectiveComplete } from '@/lib/gameplay/objectives'
import type { EnvironmentStatus, GameAction, Mission } from '@/types'
import { STEP_MISSIONS } from './legacy-mission'

const won = (mission: Mission, status: EnvironmentStatus) =>
  mission.objectives.every((objective) => isObjectiveComplete(objective, status))

function play(
  mission: Mission,
  status: EnvironmentStatus,
  choose: (status: EnvironmentStatus) => GameAction | undefined | null
) {
  let taps = 0
  while (!won(mission, status) && taps < 30) {
    const action = choose(status)
    if (!action) break
    status = applyAction(status, action, action, 0, 0).status
    taps += 1
  }
  return { status, taps }
}

const cases = STEP_MISSIONS.flatMap((mission) =>
  DIFFICULTY_ORDER.map((difficulty) => [mission.level, difficulty, mission] as const))

describe.each(cases)('guidance on level %i, %s', (_level, difficulty, mission) => {
  const start = () => getStartingStatus(mission, difficulty)

  it('wins in at most twelve actions by following the next step', () => {
    const { status, taps } = play(mission, start(), (s) => nextStep(mission.objectives, s))
    expect(won(mission, status)).toBe(true)
    expect(taps).toBeLessThanOrEqual(12)
    expect(openHotspots(mission.objectives, status)).toEqual([])
  })

  it.each(['first', 'last'])('wins by following the %s marker on the map', (which) => {
    const { status } = play(mission, start(), (s) => {
      const open = openHotspots(mission.objectives, s)
      return (which === 'first' ? open[0] : open.at(-1))?.recommendedAction
        ?? nextStep(mission.objectives, s)
    })
    expect(won(mission, status)).toBe(true)
  })

  it('only advises actions that belong to the mission', () => {
    for (const hotspot of openHotspots(mission.objectives, start())) {
      expect(isActionRelevant(hotspot.recommendedAction, mission.objectives)).toBe(true)
    }
  })
})
