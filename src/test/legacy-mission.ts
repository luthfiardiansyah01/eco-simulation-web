import { MISSIONS } from '@/data/regions'
import type { Mission } from '@/types'

/**
 * The missions as the step-by-step engine played them. Older app versions still
 * do, and mission_catalog keeps these targets for them.
 */
export const LEGACY_LEVEL_ONE: Mission = {
  ...MISSIONS[0],
  objectives: [
    { label: 'Reduce water pollution below 20%', metric: 'pollution', comparator: 'lte', target: 20 },
    { label: 'Restore fish population above 60%', metric: 'fishPopulation', comparator: 'gte', target: 60 },
    { label: 'Plant 50 riverbank trees', metric: 'trees', comparator: 'gte', target: 50 },
  ],
}

export const LEGACY_LEVEL_TWO: Mission = {
  ...MISSIONS[1],
  objectives: [
    { label: 'Plant 100 native trees', metric: 'trees', comparator: 'gte', target: 100 },
    { label: 'Restore biodiversity above 60%', metric: 'biodiversity', comparator: 'gte', target: 60 },
    { label: 'Deploy 5 survey drones to map illegal logging', metric: 'drones', comparator: 'gte', target: 5 },
  ],
}

/** Every mission the step-by-step engine can be asked to judge. */
export const STEP_MISSIONS: Mission[] = [LEGACY_LEVEL_ONE, LEGACY_LEVEL_TWO]
