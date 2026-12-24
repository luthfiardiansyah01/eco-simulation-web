import { MISSIONS } from '@/data/regions'
import type { Mission } from '@/types'

/**
 * Level 1 as the step-by-step engine played it. Older app versions still do,
 * and mission_catalog keeps these targets for them.
 */
export const LEGACY_LEVEL_ONE: Mission = {
  ...MISSIONS[0],
  rounds: undefined,
  objectives: [
    { label: 'Reduce water pollution below 20%', metric: 'pollution', comparator: 'lte', target: 20 },
    { label: 'Restore fish population above 60%', metric: 'fishPopulation', comparator: 'gte', target: 60 },
    { label: 'Plant 50 riverbank trees', metric: 'trees', comparator: 'gte', target: 50 },
  ],
}

/** Every mission the step-by-step engine can be asked to judge. */
export const STEP_MISSIONS: Mission[] = [LEGACY_LEVEL_ONE, ...MISSIONS.filter((m) => !m.rounds && m.level !== 1)]
