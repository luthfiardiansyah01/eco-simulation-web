import type { AlertLevel, SensorNodeId } from './types'

/**
 * Demo parameters. Every number here is a placeholder for the simulation and
 * must be replaced with calibrated values once real sensors are installed.
 */

/** Simulated minutes advanced per simulation step. */
export const SIM_STEP_MIN = 5

/** Simulated travel time of a rise from upstream to midstream, in minutes. */
export const LAG_UP_TO_MID_MIN = 120
/** Simulated travel time of a rise from midstream to downstream, in minutes. */
export const LAG_MID_TO_DOWN_MIN = 180
export const LAG_TOTAL_MIN = LAG_UP_TO_MID_MIN + LAG_MID_TO_DOWN_MIN

/** Upstream rise in cm per mm/h of rain, when the river has fully responded. */
export const GAIN_CM_PER_MMH = 4
export const TAU_RISE_MIN = 45
export const TAU_FALL_MIN = 120

/** How much of the upstream rise is still present at each node further down. */
export const ATTENUATION_MID = 0.9
export const ATTENUATION_DOWN = 0.85

/** Upstream rise (cm above its base level) below which no forecast is made. */
export const MIN_FORECAST_RISE_CM = 20
/** Rate of change (cm/h) beyond which a node counts as rising or falling. */
export const TREND_THRESHOLD_CM_PER_H = 10
/** Window used to estimate the trend, in simulation steps. */
export const TREND_WINDOW_STEPS = 6

/** Rainfall (mm/h) at or above which a post is reported as "Hujan". */
export const RAIN_THRESHOLD_MMH = 1

/** Newest readings kept per node. 160 steps x 5 min = 800 simulated minutes. */
export const HISTORY_LIMIT = 160

/** Fixed virtual clock so simulated timestamps are deterministic. */
export const SIM_EPOCH_MS = Date.UTC(2026, 11, 5, 19, 0, 0)

export type NodeConfig = {
  id: SensorNodeId
  /** Indonesian copy; translated through `t()`. */
  label: string
  place: string
  baseLevelCm: number
  thresholds: { waspada: number; siaga: number; awas: number }
}

export const NODE_CONFIG: Record<SensorNodeId, NodeConfig> = {
  upstream: {
    id: 'upstream',
    label: 'Simpul Hulu',
    place: 'Bogor',
    baseLevelCm: 60,
    thresholds: { waspada: 150, siaga: 220, awas: 300 },
  },
  midstream: {
    id: 'midstream',
    label: 'Simpul Tengah',
    place: 'Antara hulu dan hilir',
    baseLevelCm: 90,
    thresholds: { waspada: 180, siaga: 260, awas: 340 },
  },
  downstream: {
    id: 'downstream',
    label: 'Simpul Hilir',
    place: 'Jakarta',
    baseLevelCm: 120,
    thresholds: { waspada: 200, siaga: 280, awas: 360 },
  },
}

export const ALERT_ORDER: AlertLevel[] = ['normal', 'waspada', 'siaga', 'awas']

/** Longest water level shown on the diagram scale, in cm. */
export const DIAGRAM_MAX_LEVEL_CM = 420

/** How often the live feed is polled, in milliseconds. */
export const LIVE_POLL_MS = 60_000
/** Live data older than this is shown as stale, never as current. */
export const LIVE_STALE_AFTER_MS = 60 * 60_000
