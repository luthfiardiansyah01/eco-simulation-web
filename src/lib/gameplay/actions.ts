import type { EnvironmentStatus, EventLog, GameAction } from '@/types'
import { translate, type Language } from '@/lib/i18n'

export type ActionCost = { credits?: number; energy?: number }

export const ACTION_COSTS: Record<GameAction, ActionCost> = {
  clean_waste: { credits: 150 },
  plant_tree: { credits: 300 },
  scan_water: { energy: 10 },
  deploy_drone: { energy: 30 },
  build_filter: { credits: 300 },
  open_map: {},
  analyze_area: {},
  return_base: {},
}

/** How far one action moves the ecosystem. Mirrored in supabase replay_mission(). */
export const ACTION_STEPS = {
  cleanPollution: 15,
  cleanFish: 9,
  plantTrees: 10,
  plantBiodiversity: 10,
  filterWater: 16,
  filterFish: 12,
} as const

export function formatCost(cost: ActionCost): string {
  const parts: string[] = []
  if (cost.credits) parts.push(`-${cost.credits}💰`)
  if (cost.energy) parts.push(`-${cost.energy}⚡`)
  return parts.length > 0 ? parts.join(' ') : '—'
}

export function canAfford(cost: ActionCost, status: EnvironmentStatus): boolean {
  return (cost.credits ?? 0) <= status.credits
    && (cost.energy ?? 0) <= status.energy
}

export function applyAction(
  prev: EnvironmentStatus,
  action: GameAction,
  label: string,
  treeTarget: number,
  droneTarget: number,
  language: Language = 'id'
): { status: EnvironmentStatus; message: string; type: EventLog['type'] } {
  const cost = ACTION_COSTS[action]
  const next: EnvironmentStatus = {
    ...prev,
    credits: prev.credits - (cost.credits ?? 0),
    energy: prev.energy - (cost.energy ?? 0),
  }

  let message = translate(language, 'Aksi: {label}', { label })
  let type: EventLog['type'] = 'info'

  switch (action) {
    case 'clean_waste':
      next.pollution = Math.max(0, prev.pollution - ACTION_STEPS.cleanPollution)
      if (next.pollution < prev.pollution) {
        next.fishPopulation = Math.min(100, prev.fishPopulation + ACTION_STEPS.cleanFish)
      }
      message = translate(language, 'Sampah dibersihkan')
      type = 'success'
      break
    case 'plant_tree':
      next.trees = prev.trees + ACTION_STEPS.plantTrees
      next.biodiversity = Math.min(100, prev.biodiversity + ACTION_STEPS.plantBiodiversity)
      message = translate(language, 'Pohon ditanam ({count}/{target})', {
        count: next.trees,
        target: treeTarget,
      })
      type = 'success'
      break
    case 'scan_water':
      message = translate(language, 'Kualitas air: {quality}%', {
        quality: prev.waterQuality,
      })
      break
    case 'deploy_drone':
      next.drones = prev.drones + 1
      message = translate(language, 'Drone diterbangkan ({count}/{target})', {
        count: next.drones,
        target: droneTarget,
      })
      type = 'success'
      break
    case 'build_filter':
      next.waterQuality = Math.min(100, prev.waterQuality + ACTION_STEPS.filterWater)
      next.fishPopulation = Math.min(100, prev.fishPopulation + ACTION_STEPS.filterFish)
      message = translate(language, 'Filter terpasang — ikan mulai kembali')
      type = 'success'
      break
    default:
      message = translate(language, 'Aksi: {label}', { label })
  }

  return { status: next, message, type }
}
