/** Which mission a returning player should be offered first. */
import { MISSIONS } from '@/data/regions'
import type { Mission, UserProgress } from '@/types'

export type Continue = {
  mission: Mission
  /** Every mission is done, so this one is being offered again. */
  allDone: boolean
}

/** Null when the player has not finished anything yet: there is nothing to continue. */
export function missionToContinue(
  progress: Pick<UserProgress, 'regionId' | 'completedLevels'>[]
): Continue | null {
  const done = (mission: Mission) =>
    progress.some(
      (entry) => entry.regionId === mission.regionId && entry.completedLevels.includes(mission.level)
    )

  const finished = MISSIONS.filter(done)
  if (finished.length === 0) return null

  const next = MISSIONS.find((mission) => !done(mission))
  return next
    ? { mission: next, allDone: false }
    : { mission: finished[finished.length - 1], allDone: true }
}
