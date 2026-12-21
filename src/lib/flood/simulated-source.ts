import { HISTORY_LIMIT, SIM_STEP_MIN } from './config'
import { SCENARIOS, readingsAt } from './simulator'
import type {
  FloodSnapshot,
  ScenarioId,
  SensorHistory,
  SensorSource,
  SimulationControlState,
  SimulationSpeed,
} from './types'
import { SENSOR_NODE_IDS } from './types'

/** Real time between simulation ticks. Each tick runs `speed` steps. */
export const TICK_REAL_MS = 500

function emptyHistory(): SensorHistory {
  return { upstream: [], midstream: [], downstream: [] }
}

/**
 * A sensor source that plays back a scripted scenario. It exists only for the
 * demo; the monitor talks to it through the `SensorSource` interface, so a
 * live source can replace it without touching the UI.
 */
export class SimulatedSensorSource implements SensorSource {
  readonly kind = 'simulated' as const

  private scenarioId: ScenarioId
  private speed: SimulationSpeed = 1
  private elapsedMin = 0
  private running = false
  private history: SensorHistory = emptyHistory()
  private snapshot: FloodSnapshot | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private control: SimulationControlState
  private listeners = new Set<(snapshot: FloodSnapshot) => void>()
  private controlListeners = new Set<(state: SimulationControlState) => void>()

  constructor(scenarioId: ScenarioId = 'upstream-rain') {
    this.scenarioId = scenarioId
    this.recordStep()
    this.control = this.computeControl()
  }

  getSnapshot(): FloodSnapshot | null {
    return this.snapshot
  }

  /** Stable between changes, so it is safe to use with `useSyncExternalStore`. */
  getControlState(): SimulationControlState {
    return this.control
  }

  private computeControl(): SimulationControlState {
    const durationMin = SCENARIOS[this.scenarioId].durationMin
    return {
      scenarioId: this.scenarioId,
      speed: this.speed,
      running: this.running,
      finished: this.elapsedMin >= durationMin,
      elapsedMin: this.elapsedMin,
      durationMin,
    }
  }

  subscribe(listener: (snapshot: FloodSnapshot) => void): () => void {
    this.listeners.add(listener)
    if (this.snapshot) listener(this.snapshot)
    return () => {
      this.listeners.delete(listener)
    }
  }

  subscribeControls(
    listener: (state: SimulationControlState) => void
  ): () => void {
    this.controlListeners.add(listener)
    listener(this.getControlState())
    return () => {
      this.controlListeners.delete(listener)
    }
  }

  start(): void {
    if (this.running) return
    if (this.computeControl().finished) return
    this.running = true
    this.timer = setInterval(() => this.tick(), TICK_REAL_MS)
    this.emitControls()
  }

  stop(): void {
    if (!this.running && this.timer === null) return
    this.running = false
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
    this.emitControls()
  }

  setSpeed(speed: SimulationSpeed): void {
    this.speed = speed
    this.emitControls()
  }

  /** Switches scenario and restarts it from the beginning, paused. */
  setScenario(scenarioId: ScenarioId): void {
    this.stop()
    this.scenarioId = scenarioId
    this.resetState()
  }

  /** Restarts the current scenario from the beginning, paused. */
  reset(): void {
    this.stop()
    this.resetState()
  }

  private resetState(): void {
    this.elapsedMin = 0
    this.history = emptyHistory()
    this.snapshot = null
    this.recordStep()
    this.emit()
    this.emitControls()
  }

  private tick(): void {
    const duration = SCENARIOS[this.scenarioId].durationMin
    for (let i = 0; i < this.speed; i += 1) {
      if (this.elapsedMin >= duration) break
      this.elapsedMin = Math.min(duration, this.elapsedMin + SIM_STEP_MIN)
      this.recordStep()
    }
    this.emit()
    if (this.elapsedMin >= duration) {
      this.stop()
    } else {
      this.emitControls()
    }
  }

  private recordStep(): void {
    const readings = readingsAt(this.scenarioId, this.elapsedMin)
    for (const nodeId of SENSOR_NODE_IDS) {
      const series = [...this.history[nodeId], readings[nodeId]]
      this.history[nodeId] =
        series.length > HISTORY_LIMIT ? series.slice(-HISTORY_LIMIT) : series
    }
    this.snapshot = {
      timestamp: readings.upstream.timestamp,
      readings,
      history: {
        upstream: this.history.upstream,
        midstream: this.history.midstream,
        downstream: this.history.downstream,
      },
    }
  }

  private emit(): void {
    if (!this.snapshot) return
    for (const listener of this.listeners) listener(this.snapshot)
  }

  private emitControls(): void {
    this.control = this.computeControl()
    for (const listener of this.controlListeners) listener(this.control)
  }
}
