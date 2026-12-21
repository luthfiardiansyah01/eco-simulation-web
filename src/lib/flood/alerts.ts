import { ALERT_ORDER, NODE_CONFIG, RAIN_THRESHOLD_MMH } from './config'
import type {
  AlertLevel,
  FloodSnapshot,
  Forecast,
  SensorHistory,
  SensorNodeId,
} from './types'
import { SENSOR_NODE_IDS } from './types'

export function alertRank(level: AlertLevel): number {
  return ALERT_ORDER.indexOf(level)
}

export function maxAlert(a: AlertLevel, b: AlertLevel): AlertLevel {
  return alertRank(a) >= alertRank(b) ? a : b
}

export function levelForReading(
  nodeId: SensorNodeId,
  waterLevelCm: number
): AlertLevel {
  const { thresholds } = NODE_CONFIG[nodeId]
  if (waterLevelCm >= thresholds.awas) return 'awas'
  if (waterLevelCm >= thresholds.siaga) return 'siaga'
  if (waterLevelCm >= thresholds.waspada) return 'waspada'
  return 'normal'
}

export type CommunityAlert = {
  level: AlertLevel
  /** `current` when the downstream gauge already shows it, `forecast` when it is expected. */
  reason: 'current' | 'forecast'
}

/**
 * The alert a downstream school or community should act on: the higher of
 * what the downstream gauge shows now and what the forecast expects to arrive.
 */
export function communityAlert(
  snapshot: FloodSnapshot,
  forecast: Forecast
): CommunityAlert {
  const current = levelForReading(
    'downstream',
    snapshot.readings.downstream.waterLevelCm
  )
  if (forecast.status === 'incoming') {
    const level = maxAlert(current, forecast.predictedLevel)
    return {
      level,
      reason: alertRank(forecast.predictedLevel) > alertRank(current)
        ? 'forecast'
        : 'current',
    }
  }
  return { level: current, reason: 'current' }
}

export type AlertContent = {
  /** Indonesian source copy, translated by the UI through `t()`. */
  title: string
  message: string
  /** Vibration pattern in milliseconds (vibrate, pause, vibrate, ...). */
  vibration: number[]
  /** How many times the alert sound repeats when the level is first reached. */
  soundRepeats: number
}

export const ALERT_CONTENT: Record<AlertLevel, AlertContent> = {
  normal: {
    title: 'Normal',
    message: 'Kondisi sungai aman. Tidak ada tindakan khusus.',
    vibration: [],
    soundRepeats: 0,
  },
  waspada: {
    title: 'Waspada',
    message:
      'Muka air mulai naik. Pantau informasi terbaru dan siapkan tas darurat.',
    vibration: [200],
    soundRepeats: 1,
  },
  siaga: {
    title: 'Siaga',
    message:
      'Bersiap mengungsi. Pindahkan barang penting ke tempat tinggi dan siapkan pendamping bagi lansia dan penyandang disabilitas.',
    vibration: [300, 150, 300],
    soundRepeats: 2,
  },
  awas: {
    title: 'Awas',
    message:
      'Segera menuju titik evakuasi. Dahulukan lansia, anak-anak, dan penyandang disabilitas.',
    vibration: [500, 150, 500, 150, 500],
    soundRepeats: 3,
  },
}

/** Whether a post reports rain, as a plain yes/no like a rain gauge board. */
export function isRaining(rainfallMmH: number): boolean {
  return rainfallMmH >= RAIN_THRESHOLD_MMH
}

export type AlertEvent = {
  timestamp: number
  nodeId: SensorNodeId
  from: AlertLevel
  to: AlertLevel
}

/**
 * Every change of alert level seen in the history, newest first. Derived from
 * the readings, so it needs no extra state and stays correct after a reset.
 */
export function alertEvents(history: SensorHistory, limit = 8): AlertEvent[] {
  const events: AlertEvent[] = []
  for (const nodeId of SENSOR_NODE_IDS) {
    let previous: AlertLevel = 'normal'
    for (const reading of history[nodeId]) {
      const level = levelForReading(nodeId, reading.waterLevelCm)
      if (level !== previous) {
        events.push({ timestamp: reading.timestamp, nodeId, from: previous, to: level })
        previous = level
      }
    }
  }
  events.sort((a, b) => b.timestamp - a.timestamp)
  return events.slice(0, limit)
}
