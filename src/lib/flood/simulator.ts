import {
  ATTENUATION_DOWN,
  ATTENUATION_MID,
  GAIN_CM_PER_MMH,
  LAG_MID_TO_DOWN_MIN,
  LAG_UP_TO_MID_MIN,
  NODE_CONFIG,
  SIM_EPOCH_MS,
  SIM_STEP_MIN,
  TAU_FALL_MIN,
  TAU_RISE_MIN,
} from './config'
import type { ScenarioId, SensorNodeId, SensorReading } from './types'
import { SENSOR_NODE_IDS } from './types'

type RainPulse = { startMin: number; endMin: number; intensityMmH: number }

export type Scenario = {
  id: ScenarioId
  durationMin: number
  pulses: RainPulse[]
}

/** Indonesian copy for the scenario picker. */
export const SCENARIO_COPY: Record<
  ScenarioId,
  { title: string; description: string }
> = {
  normal: {
    title: 'Normal',
    description: 'Gerimis ringan di hulu. Sungai tetap aman.',
  },
  'upstream-rain': {
    title: 'Hujan di hulu',
    description: 'Hujan deras 2 jam di hulu. Hilir naik hingga Waspada.',
  },
  'major-flood': {
    title: 'Banjir besar',
    description: 'Hujan sangat deras berkepanjangan. Hilir mencapai Awas.',
  },
}

export const SCENARIO_ORDER: ScenarioId[] = [
  'normal',
  'upstream-rain',
  'major-flood',
]

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  normal: {
    id: 'normal',
    durationMin: 600,
    pulses: [{ startMin: 0, endMin: 120, intensityMmH: 4 }],
  },
  'upstream-rain': {
    id: 'upstream-rain',
    durationMin: 960,
    pulses: [{ startMin: 30, endMin: 150, intensityMmH: 45 }],
  },
  'major-flood': {
    id: 'major-flood',
    durationMin: 1080,
    pulses: [
      { startMin: 20, endMin: 240, intensityMmH: 80 },
      { startMin: 330, endMin: 450, intensityMmH: 60 },
    ],
  },
}

export function isScenarioId(value: unknown): value is ScenarioId {
  return typeof value === 'string' && value in SCENARIOS
}

export function rainAt(scenario: Scenario, minute: number): number {
  if (minute < 0) return 0
  let total = 0
  for (const pulse of scenario.pulses) {
    if (minute >= pulse.startMin && minute < pulse.endMin) {
      total += pulse.intensityMmH
    }
  }
  return total
}

const upstreamCache = new Map<ScenarioId, number[]>()

/**
 * Upstream water level at every simulation step, from a first-order response
 * to rainfall: the river rises quickly and recedes slowly.
 */
function upstreamSeries(scenario: Scenario): number[] {
  const cached = upstreamCache.get(scenario.id)
  if (cached) return cached

  const base = NODE_CONFIG.upstream.baseLevelCm
  const steps = Math.ceil(scenario.durationMin / SIM_STEP_MIN) + 1
  const series: number[] = [base]
  let level = base
  for (let i = 1; i < steps; i += 1) {
    const target = base + GAIN_CM_PER_MMH * rainAt(scenario, i * SIM_STEP_MIN)
    const tau = target > level ? TAU_RISE_MIN : TAU_FALL_MIN
    level += (target - level) * (1 - Math.exp(-SIM_STEP_MIN / tau))
    series.push(level)
  }
  upstreamCache.set(scenario.id, series)
  return series
}

function upstreamLevelAt(scenario: Scenario, minute: number): number {
  const base = NODE_CONFIG.upstream.baseLevelCm
  if (minute <= 0) return base
  const series = upstreamSeries(scenario)
  const index = Math.min(series.length - 1, Math.round(minute / SIM_STEP_MIN))
  return series[index]
}

/** Small deterministic wobble so the demo does not look like a perfect curve. */
function wobble(minute: number, nodeIndex: number): number {
  return Math.sin(minute * 0.37 + nodeIndex * 2.1) * 0.6
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * The simulated readings of all three nodes at a given simulated minute.
 * Pure and deterministic: the same scenario and minute always give the same
 * numbers, which keeps the demo repeatable and the tests simple.
 */
export function readingsAt(
  scenarioId: ScenarioId,
  minute: number
): Record<SensorNodeId, SensorReading> {
  const scenario = SCENARIOS[scenarioId]
  const timestamp = SIM_EPOCH_MS + minute * 60_000
  const upBase = NODE_CONFIG.upstream.baseLevelCm

  const upRise = upstreamLevelAt(scenario, minute) - upBase
  const midRise = upstreamLevelAt(scenario, minute - LAG_UP_TO_MID_MIN) - upBase
  const downRise =
    upstreamLevelAt(scenario, minute - LAG_UP_TO_MID_MIN - LAG_MID_TO_DOWN_MIN) -
    upBase

  const levels: Record<SensorNodeId, number> = {
    upstream: NODE_CONFIG.upstream.baseLevelCm + upRise,
    midstream: NODE_CONFIG.midstream.baseLevelCm + ATTENUATION_MID * midRise,
    downstream: NODE_CONFIG.downstream.baseLevelCm + ATTENUATION_DOWN * downRise,
  }
  const rain: Record<SensorNodeId, number> = {
    upstream: rainAt(scenario, minute),
    midstream: 0.7 * rainAt(scenario, minute - 60),
    downstream: 0.5 * rainAt(scenario, minute - 120),
  }

  const result = {} as Record<SensorNodeId, SensorReading>
  SENSOR_NODE_IDS.forEach((nodeId, index) => {
    result[nodeId] = {
      nodeId,
      timestamp,
      waterLevelCm: round1(levels[nodeId] + wobble(minute, index)),
      rainfallMmH: round1(rain[nodeId]),
      quality: 'ok',
    }
  })
  return result
}
