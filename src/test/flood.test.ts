import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ALERT_CONTENT,
  alertEvents,
  alertRank,
  isRaining,
  communityAlert,
  levelForReading,
  maxAlert,
} from '@/lib/flood/alerts'
import {
  HISTORY_LIMIT,
  LAG_TOTAL_MIN,
  NODE_CONFIG,
  SIM_STEP_MIN,
} from '@/lib/flood/config'
import { forecastDownstream, trendOf } from '@/lib/flood/forecast'
import {
  SCENARIOS,
  SCENARIO_ORDER,
  isScenarioId,
  rainAt,
  readingsAt,
} from '@/lib/flood/simulator'
import {
  SimulatedSensorSource,
  TICK_REAL_MS,
} from '@/lib/flood/simulated-source'
import {
  SENSOR_NODE_IDS,
  type AlertLevel,
  type FloodSnapshot,
  type ScenarioId,
  type SensorHistory,
  type SensorNodeId,
} from '@/lib/flood/types'

function historyUpTo(scenarioId: ScenarioId, untilMin: number): SensorHistory {
  const history: SensorHistory = { upstream: [], midstream: [], downstream: [] }
  for (let minute = 0; minute <= untilMin; minute += SIM_STEP_MIN) {
    const readings = readingsAt(scenarioId, minute)
    for (const id of SENSOR_NODE_IDS) history[id].push(readings[id])
  }
  return history
}

function snapshotAt(scenarioId: ScenarioId, minute: number): FloodSnapshot {
  const history = historyUpTo(scenarioId, minute)
  return {
    timestamp: history.upstream[history.upstream.length - 1].timestamp,
    readings: {
      upstream: history.upstream[history.upstream.length - 1],
      midstream: history.midstream[history.midstream.length - 1],
      downstream: history.downstream[history.downstream.length - 1],
    },
    history,
  }
}

function peakLevel(scenarioId: ScenarioId, nodeId: SensorNodeId): AlertLevel {
  let level: AlertLevel = 'normal'
  const { durationMin } = SCENARIOS[scenarioId]
  for (let minute = 0; minute <= durationMin; minute += SIM_STEP_MIN) {
    const reading = readingsAt(scenarioId, minute)[nodeId]
    level = maxAlert(level, levelForReading(nodeId, reading.waterLevelCm))
  }
  return level
}

describe('flood simulator', () => {
  it('is deterministic for the same scenario and minute', () => {
    expect(readingsAt('major-flood', 200)).toEqual(readingsAt('major-flood', 200))
  })

  it('starts every node near its base level with quality ok', () => {
    const readings = readingsAt('upstream-rain', 0)
    for (const id of SENSOR_NODE_IDS) {
      expect(readings[id].quality).toBe('ok')
      expect(
        Math.abs(readings[id].waterLevelCm - NODE_CONFIG[id].baseLevelCm)
      ).toBeLessThan(1)
    }
  })

  it('sums overlapping rain pulses and ignores times outside them', () => {
    const scenario = SCENARIOS['upstream-rain']
    expect(rainAt(scenario, -10)).toBe(0)
    expect(rainAt(scenario, 60)).toBe(45)
    expect(rainAt(scenario, 150)).toBe(0)
  })

  it('reaches the intended alert level at each node per scenario', () => {
    expect(peakLevel('normal', 'downstream')).toBe('normal')
    expect(peakLevel('normal', 'upstream')).toBe('normal')
    expect(peakLevel('upstream-rain', 'upstream')).toBe('siaga')
    expect(peakLevel('upstream-rain', 'downstream')).toBe('waspada')
    expect(peakLevel('major-flood', 'upstream')).toBe('awas')
    expect(peakLevel('major-flood', 'downstream')).toBe('awas')
  })

  it('delays the rise at downstream by roughly the travel time', () => {
    const { durationMin } = SCENARIOS['major-flood']
    let upPeak = { minute: 0, level: -Infinity }
    let downPeak = { minute: 0, level: -Infinity }
    for (let minute = 0; minute <= durationMin; minute += SIM_STEP_MIN) {
      const readings = readingsAt('major-flood', minute)
      if (readings.upstream.waterLevelCm > upPeak.level) {
        upPeak = { minute, level: readings.upstream.waterLevelCm }
      }
      if (readings.downstream.waterLevelCm > downPeak.level) {
        downPeak = { minute, level: readings.downstream.waterLevelCm }
      }
    }
    expect(Math.abs(downPeak.minute - upPeak.minute - LAG_TOTAL_MIN)).toBeLessThanOrEqual(
      30
    )
  })

  it('validates scenario ids', () => {
    expect(isScenarioId('normal')).toBe(true)
    expect(isScenarioId('tsunami')).toBe(false)
    expect(SCENARIO_ORDER).toHaveLength(3)
  })
})

describe('alert levels', () => {
  it('maps a reading to a level using the node thresholds', () => {
    const { thresholds } = NODE_CONFIG.downstream
    expect(levelForReading('downstream', thresholds.waspada - 1)).toBe('normal')
    expect(levelForReading('downstream', thresholds.waspada)).toBe('waspada')
    expect(levelForReading('downstream', thresholds.siaga)).toBe('siaga')
    expect(levelForReading('downstream', thresholds.awas)).toBe('awas')
  })

  it('orders levels and picks the higher one', () => {
    expect(alertRank('awas')).toBeGreaterThan(alertRank('siaga'))
    expect(maxAlert('waspada', 'siaga')).toBe('siaga')
    expect(maxAlert('awas', 'normal')).toBe('awas')
  })

  it('has content and vibration that grow with severity', () => {
    expect(ALERT_CONTENT.normal.vibration).toEqual([])
    expect(ALERT_CONTENT.awas.vibration.length).toBeGreaterThan(
      ALERT_CONTENT.waspada.vibration.length
    )
    expect(ALERT_CONTENT.awas.soundRepeats).toBeGreaterThan(
      ALERT_CONTENT.siaga.soundRepeats
    )
  })
})

describe('forecast', () => {
  it('detects rising, steady and falling trends', () => {
    const history = historyUpTo('upstream-rain', 250)
    expect(trendOf(history.upstream.slice(0, 20)).trend).toBe('rising')
    expect(trendOf(history.upstream.slice(0, 3)).trend).toBe('steady')
    expect(trendOf(history.upstream).trend).toBe('falling')
    expect(trendOf(historyUpTo('upstream-rain', 900).upstream).trend).toBe('steady')
    expect(trendOf([]).trend).toBe('steady')
  })

  it('makes no forecast in the normal scenario', () => {
    const forecast = forecastDownstream(historyUpTo('normal', 300))
    expect(forecast.status).toBe('none')
    expect(forecast.etaMinutes).toBeNull()
    expect(forecast.predictedLevel).toBe('normal')
  })

  it('warns early: an incoming rise is forecast before downstream reacts', () => {
    const snapshot = snapshotAt('major-flood', 150)
    const forecast = forecastDownstream(snapshot.history)
    expect(forecast.status).toBe('incoming')
    expect(forecast.etaMinutes).toBeGreaterThanOrEqual(LAG_TOTAL_MIN)
    expect(forecast.predictedLevel).toBe('awas')
    expect(forecast.isDemoModel).toBe(true)
    expect(
      levelForReading('downstream', snapshot.readings.downstream.waterLevelCm)
    ).toBe('normal')
    expect(communityAlert(snapshot, forecast)).toEqual({
      level: 'awas',
      reason: 'forecast',
    })
  })

  it('counts down the arrival time and then reports arrival', () => {
    const early = forecastDownstream(historyUpTo('upstream-rain', 400))
    const later = forecastDownstream(historyUpTo('upstream-rain', 460))
    expect(early.status).toBe('incoming')
    expect(later.etaMinutes!).toBeLessThan(early.etaMinutes!)

    const arrived = forecastDownstream(historyUpTo('upstream-rain', 900))
    expect(arrived.status).toBe('arrived')
    expect(arrived.etaMinutes).toBe(0)
  })

  it('relies on the gauge once the forecast has arrived', () => {
    const snapshot = snapshotAt('upstream-rain', 900)
    const forecast = forecastDownstream(snapshot.history)
    const alert = communityAlert(snapshot, forecast)
    expect(alert.reason).toBe('current')
  })
})

describe('SimulatedSensorSource', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('emits the first snapshot to new subscribers and starts paused', () => {
    const source = new SimulatedSensorSource('upstream-rain')
    const listener = vi.fn()
    source.subscribe(listener)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(source.kind).toBe('simulated')
    expect(source.getControlState().running).toBe(false)
    expect(source.getControlState().elapsedMin).toBe(0)
  })

  it('advances one step per tick at 1x and several at higher speed', () => {
    const source = new SimulatedSensorSource('upstream-rain')
    source.start()
    vi.advanceTimersByTime(TICK_REAL_MS * 2)
    expect(source.getControlState().elapsedMin).toBe(SIM_STEP_MIN * 2)

    source.setSpeed(4)
    vi.advanceTimersByTime(TICK_REAL_MS)
    expect(source.getControlState().elapsedMin).toBe(SIM_STEP_MIN * 6)
    source.stop()
  })

  it('stops by itself when the scenario ends', () => {
    const source = new SimulatedSensorSource('normal')
    source.setSpeed(4)
    source.start()
    vi.advanceTimersByTime(TICK_REAL_MS * 200)
    const state = source.getControlState()
    expect(state.finished).toBe(true)
    expect(state.running).toBe(false)
    expect(state.elapsedMin).toBe(SCENARIOS.normal.durationMin)

    source.start()
    expect(source.getControlState().running).toBe(false)
  })

  it('switches scenario and resets to the beginning, paused', () => {
    const source = new SimulatedSensorSource('upstream-rain')
    source.start()
    vi.advanceTimersByTime(TICK_REAL_MS * 10)
    source.setScenario('major-flood')
    const state = source.getControlState()
    expect(state.scenarioId).toBe('major-flood')
    expect(state.elapsedMin).toBe(0)
    expect(state.running).toBe(false)
    expect(source.getSnapshot()!.history.upstream).toHaveLength(1)
  })

  it('caps the history length', () => {
    const source = new SimulatedSensorSource('major-flood')
    source.setSpeed(4)
    source.start()
    vi.advanceTimersByTime(TICK_REAL_MS * 300)
    expect(source.getSnapshot()!.history.upstream.length).toBeLessThanOrEqual(
      HISTORY_LIMIT
    )
  })

  it('notifies control listeners and supports unsubscribing', () => {
    const source = new SimulatedSensorSource()
    const controls = vi.fn()
    const unsubscribe = source.subscribeControls(controls)
    source.start()
    expect(controls).toHaveBeenLastCalledWith(
      expect.objectContaining({ running: true })
    )
    unsubscribe()
    const calls = controls.mock.calls.length
    source.stop()
    expect(controls.mock.calls.length).toBe(calls)
  })
})

describe('rain status and alert history', () => {
  it('reports rain at or above the threshold and not below it', () => {
    expect(isRaining(0)).toBe(false)
    expect(isRaining(0.9)).toBe(false)
    expect(isRaining(1)).toBe(true)
    expect(isRaining(45)).toBe(true)
  })

  it('has no events while every post stays normal', () => {
    const source = new SimulatedSensorSource('normal')
    source.reset()
    const snapshot = source.getSnapshot()
    expect(alertEvents(snapshot!.history)).toEqual([])
  })

  it('lists level changes newest first, upstream before downstream', () => {
    const history = { upstream: [], midstream: [], downstream: [] } as unknown as FloodSnapshot['history']
    for (let minute = 0; minute <= 1000; minute += SIM_STEP_MIN) {
      const readings = readingsAt('major-flood', minute)
      for (const id of SENSOR_NODE_IDS) history[id].push(readings[id])
    }
    const events = alertEvents(history, 50)
    expect(events.length).toBeGreaterThan(0)
    for (let i = 1; i < events.length; i += 1) {
      expect(events[i - 1].timestamp).toBeGreaterThanOrEqual(events[i].timestamp)
    }
    const firstUp = events.filter((e) => e.nodeId === 'upstream').at(-1)
    const firstDown = events.filter((e) => e.nodeId === 'downstream').at(-1)
    expect(firstUp?.from).toBe('normal')
    expect(firstDown!.timestamp).toBeGreaterThan(firstUp!.timestamp)
    expect(events.some((e) => e.nodeId === 'downstream' && e.to === 'awas')).toBe(true)
  })

  it('respects the limit', () => {
    const history = { upstream: [], midstream: [], downstream: [] } as unknown as FloodSnapshot['history']
    for (let minute = 0; minute <= 1000; minute += SIM_STEP_MIN) {
      const readings = readingsAt('major-flood', minute)
      for (const id of SENSOR_NODE_IDS) history[id].push(readings[id])
    }
    expect(alertEvents(history, 3)).toHaveLength(3)
  })
})
