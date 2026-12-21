export const SENSOR_NODE_IDS = ['upstream', 'midstream', 'downstream'] as const
export type SensorNodeId = (typeof SENSOR_NODE_IDS)[number]

export type AlertLevel = 'normal' | 'waspada' | 'siaga' | 'awas'

/**
 * `ok` is a normal reading. `estimated` is filled in by the platform (for
 * example interpolated), and `missing` means the node did not report. The
 * simulator only emits `ok`; the other values exist for the live sensor stage.
 */
export type SensorQuality = 'ok' | 'estimated' | 'missing'

/**
 * One reading from one river node. The simulator and a future live sensor feed
 * produce exactly this shape, so the UI and forecast never need to know where
 * the data came from.
 */
export type SensorReading = {
  nodeId: SensorNodeId
  /** Milliseconds since the Unix epoch. The simulator uses a fixed virtual clock. */
  timestamp: number
  /** Water level above the gauge zero, in centimetres. */
  waterLevelCm: number
  /** Rainfall intensity in millimetres per hour. */
  rainfallMmH: number
  quality: SensorQuality
  /**
   * Official alert level reported by the data provider. Live readings carry it
   * because real posts have their own thresholds; the simulator leaves it out
   * and the demo thresholds in `config.ts` apply.
   */
  status?: AlertLevel
  /** Yes/no rain report, when the provider gives only a weather code. */
  raining?: boolean
  /** `false` when the provider reports no rainfall amount, only a weather code. */
  rainfallReported?: boolean
}

export type SensorHistory = Record<SensorNodeId, SensorReading[]>

export type FloodSnapshot = {
  timestamp: number
  readings: Record<SensorNodeId, SensorReading>
  /** Oldest first. Capped by the source. */
  history: SensorHistory
}

export type SensorSourceKind = 'simulated' | 'live'

/**
 * State of the live feed. `ok` is the only state in which readings may be
 * shown as current; every other state must be shown as "no data", never as
 * "normal".
 */
export type LiveFeedState = 'idle' | 'loading' | 'ok' | 'stale' | 'unconfigured' | 'error'

export type LiveFeedStatus = {
  state: LiveFeedState
  /** Provider timestamp of the newest data, milliseconds since the Unix epoch. */
  updatedAt: number | null
}

/**
 * Anything that can feed the flood monitor. The demo uses
 * `SimulatedSensorSource`; real sensors later plug in by implementing this
 * interface (for example a Supabase realtime subscription).
 */
export interface SensorSource {
  readonly kind: SensorSourceKind
  getSnapshot(): FloodSnapshot | null
  /** Returns an unsubscribe function. */
  subscribe(listener: (snapshot: FloodSnapshot) => void): () => void
  start(): void
  stop(): void
}

export type ScenarioId = 'normal' | 'upstream-rain' | 'major-flood'

export type SimulationSpeed = 1 | 2 | 4

export type SimulationControlState = {
  scenarioId: ScenarioId
  speed: SimulationSpeed
  running: boolean
  finished: boolean
  /** Simulated minutes since the scenario started. */
  elapsedMin: number
  durationMin: number
}

export type Trend = 'rising' | 'steady' | 'falling'

export type ForecastStatus = 'none' | 'incoming' | 'arrived'

export type Forecast = {
  status: ForecastStatus
  /** Trend of the upstream node over the last ~30 simulated minutes. */
  upstreamTrend: Trend
  upstreamRatePerHourCm: number
  /** Minutes until the upstream peak reaches the downstream node. */
  etaMinutes: number | null
  predictedDownstreamPeakCm: number | null
  predictedLevel: AlertLevel
  /** Always true for now: the forecast is a simple lag model, not a trained one. */
  isDemoModel: true
}
