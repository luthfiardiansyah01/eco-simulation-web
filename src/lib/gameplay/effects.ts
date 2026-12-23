import type { EnvironmentStatus, GameAction } from '@/types'

export type ChangeMetric =
  | 'pollution'
  | 'biodiversity'
  | 'waterQuality'
  | 'fishPopulation'
  | 'trees'
  | 'drones'

export type Change = { metric: ChangeMetric; from: number; to: number }

const METRICS: ChangeMetric[] = [
  'pollution',
  'biodiversity',
  'waterQuality',
  'fishPopulation',
  'trees',
  'drones',
]

export const METRIC_NAMES: Record<ChangeMetric, string> = {
  pollution: 'Polusi',
  biodiversity: 'Biodiversitas',
  waterQuality: 'Kualitas Air',
  fishPopulation: 'Populasi Ikan',
  trees: 'Pohon',
  drones: 'Drone',
}

/** Why an action changes the ecosystem. Draft text, pending teacher review. */
export const ACTION_CAUSES: Partial<Record<GameAction, string>> = {
  clean_waste: 'Sampah diangkat, jadi pembusukan yang menghabiskan oksigen berkurang.',
  plant_tree: 'Pohon memberi tempat hidup dan makanan bagi lebih banyak makhluk.',
  build_filter: 'Filter menahan kotoran, sehingga air membaik dan ikan bisa kembali.',
  deploy_drone: 'Drone hanya memetakan masalah. Alam pulih lewat tindakan setelahnya.',
  scan_water: 'Memeriksa air memberi informasi, tetapi tidak mengubah sungai.',
}

/** What actually changed, taken from the states before and after the action. */
export function describeChanges(
  before: EnvironmentStatus,
  after: EnvironmentStatus
): Change[] {
  return METRICS.filter((metric) => before[metric] !== after[metric]).map((metric) => ({
    metric,
    from: before[metric],
    to: after[metric],
  }))
}
