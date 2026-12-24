/**
 * What the player is shown so they know what to do: which actions belong to
 * this mission, which problem areas are still open, and the next step.
 */
import type { EnvironmentStatus, GameAction, MissionObjective, ObjectiveMetric } from '@/types'
import { ACTION_COSTS, canAfford } from './actions'
import { buildHotspots, getHotspotLevel, type MapHotspot } from './hotspots'
import { canAdvanceObjective, isObjectiveComplete } from './objectives'

/** The metrics each action changes. Scanning and utility actions change none. */
const ACTION_METRICS: Partial<Record<GameAction, ObjectiveMetric[]>> = {
  clean_waste: ['pollution', 'fishPopulation'],
  plant_tree: ['trees', 'biodiversity'],
  build_filter: ['fishPopulation', 'waterQuality'],
  deploy_drone: ['drones'],
}

export function isActionRelevant(action: GameAction, objectives: MissionObjective[]): boolean {
  return (ACTION_METRICS[action] ?? []).some((metric) =>
    objectives.some((objective) => objective.metric === metric))
}

function canUse(action: GameAction, objectives: MissionObjective[], status: EnvironmentStatus) {
  return canAdvanceObjective(action, objectives, status) && canAfford(ACTION_COSTS[action], status)
}

/** Cheapest sensible route: remove the source of pollution before treating water. */
const STEP_ORDER: [ObjectiveMetric, GameAction[]][] = [
  ['pollution', ['clean_waste']],
  ['fishPopulation', ['clean_waste', 'build_filter']],
  ['waterQuality', ['build_filter']],
  ['trees', ['plant_tree']],
  ['drones', ['deploy_drone']],
  ['biodiversity', ['plant_tree']],
]

export function nextStep(
  objectives: MissionObjective[],
  status: EnvironmentStatus
): GameAction | null {
  for (const [metric, actions] of STEP_ORDER) {
    const unmet = objectives.some(
      (objective) => objective.metric === metric && !isObjectiveComplete(objective, status))
    if (!unmet) continue
    const action = actions.find((candidate) => canUse(candidate, objectives, status))
    if (action) return action
  }
  return null
}

/**
 * When a problem area counts as solved. Tree thresholds are a share of the
 * mission's own target, so markers disappear one by one and all are gone when
 * the mission is won.
 */
function isSolved(id: string, objectives: MissionObjective[], status: EnvironmentStatus): boolean {
  const target = (metric: ObjectiveMetric) =>
    objectives.find((objective) => objective.metric === metric)?.target
  const pollutionOk = target('pollution') === undefined || status.pollution <= target('pollution')!
  const treesAt = (share: number) =>
    target('trees') === undefined || status.trees >= target('trees')! * share

  switch (id) {
    case 'waste-dump':
      return pollutionOk
    case 'river-waste':
      return target('waterQuality') === undefined
        ? pollutionOk
        : status.waterQuality >= target('waterQuality')!
    case 'riverbank-erosion':
      return treesAt(0.7)
    case 'illegal-logging':
      return target('drones') === undefined ? treesAt(0.85) : status.drones >= target('drones')!
    case 'flood-risk':
      return pollutionOk && treesAt(1)
    case 'fire-risk':
      return treesAt(1)
    default:
      return false
  }
}

/** Actions that fix each problem area, best first. */
const HOTSPOT_ACTIONS: Record<string, GameAction[]> = {
  'waste-dump': ['clean_waste'],
  'river-waste': ['clean_waste', 'build_filter'],
  'riverbank-erosion': ['plant_tree'],
  'illegal-logging': ['deploy_drone', 'plant_tree'],
  'flood-risk': ['clean_waste', 'plant_tree'],
  'fire-risk': ['plant_tree'],
}

/** Problem areas this mission can still fix, each with advice that helps it. */
export function openHotspots(
  objectives: MissionObjective[],
  status: EnvironmentStatus
): MapHotspot[] {
  const tracksWater = objectives.some((objective) => objective.metric === 'waterQuality')

  return buildHotspots(status).flatMap((hotspot) => {
    let actions = (HOTSPOT_ACTIONS[hotspot.id] ?? [])
      .filter((action) => isActionRelevant(action, objectives))
    if (actions.length === 0 || isSolved(hotspot.id, objectives, status)) return []
    if (hotspot.id === 'river-waste' && tracksWater) actions = ['build_filter', 'clean_waste']

    const recommendedAction =
      actions.find((action) => canUse(action, objectives, status)) ?? actions[0]
    // Without a water objective the river marker follows pollution, which the
    // player can actually change.
    const shown = hotspot.id === 'river-waste' && !tracksWater
      ? {
          metric: 'pollution' as const,
          metricValue: status.pollution,
          severity: status.pollution,
          level: getHotspotLevel(status.pollution),
        }
      : {}
    return [{ ...hotspot, ...shown, recommendedAction }]
  }).sort((a, b) => b.severity - a.severity)
}
