import { describe, expect, it } from 'vitest'
import { missionToContinue } from '@/lib/gameplay/continue'

const west = (...completedLevels: number[]) => [{ regionId: 'west-java', completedLevels }]

describe('the mission offered to a returning player', () => {
  it('has nothing to continue before the first win', () => {
    expect(missionToContinue([])).toBeNull()
    expect(missionToContinue(west())).toBeNull()
  })

  it('offers the next unfinished mission', () => {
    expect(missionToContinue(west(1))).toMatchObject({ mission: { level: 2 }, allDone: false })
  })

  it('offers the last mission again once everything is done', () => {
    expect(missionToContinue(west(1, 2))).toMatchObject({ mission: { level: 2 }, allDone: true })
  })
})
