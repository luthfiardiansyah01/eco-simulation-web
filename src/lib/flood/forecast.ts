import { levelForReading } from './alerts'
import {
  ATTENUATION_DOWN,
  LAG_TOTAL_MIN,
  MIN_FORECAST_RISE_CM,
  NODE_CONFIG,
  TAU_RISE_MIN,
  TREND_THRESHOLD_CM_PER_H,
  TREND_WINDOW_STEPS,
} from './config'
import type {
  FloodSnapshot,
  Forecast,
  SensorReading,
  SensorHistory,
  Trend,
} from './types'

const MS_PER_MIN = 60_000

export function trendOf(readings: SensorReading[]): {
  trend: Trend
  ratePerHourCm: number
} {
  if (readings.length < 2) return { trend: 'steady', ratePerHourCm: 0 }
  const latest = readings[readings.length - 1]
  const earlier = readings[Math.max(0, readings.length - 1 - TREND_WINDOW_STEPS)]
  const hours = (latest.timestamp - earlier.timestamp) / (60 * MS_PER_MIN)
  if (hours <= 0) return { trend: 'steady', ratePerHourCm: 0 }
  const rate = (latest.waterLevelCm - earlier.waterLevelCm) / hours
  const trend: Trend =
    rate >= TREND_THRESHOLD_CM_PER_H
      ? 'rising'
      : rate <= -TREND_THRESHOLD_CM_PER_H
        ? 'falling'
        : 'steady'
  return { trend, ratePerHourCm: Math.round(rate * 10) / 10 }
}

const NO_FORECAST: Forecast = {
  status: 'none',
  upstreamTrend: 'steady',
  upstreamRatePerHourCm: 0,
  etaMinutes: null,
  predictedDownstreamPeakCm: null,
  predictedLevel: 'normal',
  isDemoModel: true,
}

/**
 * A simple lag model, not a trained one: the highest upstream level seen in
 * the history is expected to reach the downstream node after the travel time,
 * scaled by how much of the rise survives downstream. While the upstream is
 * still rising, the remaining rise is added using the river's response time.
 * Real sensor data can replace this with a trained model behind the same
 * signature.
 */
export function forecastDownstream(history: SensorHistory): Forecast {
  const upstream = history.upstream
  if (upstream.length === 0) return NO_FORECAST

  const { trend, ratePerHourCm } = trendOf(upstream)
  const base = NODE_CONFIG.upstream.baseLevelCm

  let peak = upstream[0]
  for (const reading of upstream) {
    if (reading.waterLevelCm > peak.waterLevelCm) peak = reading
  }
  const peakRise = peak.waterLevelCm - base
  if (peakRise < MIN_FORECAST_RISE_CM) {
    return { ...NO_FORECAST, upstreamTrend: trend, upstreamRatePerHourCm: ratePerHourCm }
  }

  const latest = upstream[upstream.length - 1]
  const stillRising = trend === 'rising'
  const remainingRise = stillRising
    ? Math.max(0, (ratePerHourCm / 60) * TAU_RISE_MIN)
    : 0
  const projectedRise = peakRise + remainingRise
  const predictedPeak =
    NODE_CONFIG.downstream.baseLevelCm + ATTENUATION_DOWN * projectedRise

  const arrivalTimestamp = peak.timestamp + LAG_TOTAL_MIN * MS_PER_MIN
  const etaMinutes = Math.max(
    0,
    Math.round((arrivalTimestamp - latest.timestamp) / MS_PER_MIN)
  )
  const arrived = !stillRising && arrivalTimestamp <= latest.timestamp

  return {
    status: arrived ? 'arrived' : 'incoming',
    upstreamTrend: trend,
    upstreamRatePerHourCm: ratePerHourCm,
    etaMinutes: arrived ? 0 : etaMinutes,
    predictedDownstreamPeakCm: Math.round(predictedPeak),
    predictedLevel: levelForReading('downstream', predictedPeak),
    isDemoModel: true,
  }
}

export function forecastFromSnapshot(snapshot: FloodSnapshot): Forecast {
  return forecastDownstream(snapshot.history)
}
