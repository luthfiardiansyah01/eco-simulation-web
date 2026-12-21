import type { SensorNodeId } from '../types'

/**
 * Rainfall from WeatherAPI.com (https://www.weatherapi.com). This is a weather
 * service's observation and forecast for a point, not an official rain gauge,
 * and the UI says so. The coordinates are approximate.
 */
export const RAIN_LOCATIONS: Record<
  SensorNodeId,
  { label: string; lat: number; lon: number }
> = {
  upstream: { label: 'Bendung Katulampa', lat: -6.6337, lon: 106.8369 },
  midstream: { label: 'Pos Depok', lat: -6.4025, lon: 106.7942 },
  downstream: { label: 'Pintu Air Manggarai', lat: -6.2099, lon: 106.8503 },
}

/** How many hours ahead the panel summarises. */
export const RAIN_LOOKAHEAD_HOURS = 6

export type RainReport = {
  /** Provider time of the current observation, milliseconds since the Unix epoch. */
  observedAt: number
  /** Precipitation now, in mm. */
  currentMm: number
  condition: string
  /** Heaviest hour in the next hours, in mm. */
  nextMaxMm: number
  /** Highest chance of rain in the next hours, 0 to 100. */
  nextMaxChance: number
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Reads a WeatherAPI `forecast.json` response (which also carries `current`).
 * Returns `null` when the response is not usable.
 */
export function parseWeatherApi(json: unknown, nowMs: number): RainReport | null {
  if (typeof json !== 'object' || json === null) return null
  const body = json as {
    current?: Record<string, unknown>
    forecast?: { forecastday?: { hour?: Record<string, unknown>[] }[] }
  }
  const current = body.current
  if (!current) return null

  const currentMm = num(current.precip_mm)
  const observedEpoch = num(current.last_updated_epoch)
  if (currentMm === null || observedEpoch === null || currentMm < 0) return null

  const condition =
    typeof (current.condition as { text?: unknown } | undefined)?.text === 'string'
      ? ((current.condition as { text: string }).text)
      : ''

  const horizon = nowMs + RAIN_LOOKAHEAD_HOURS * 3_600_000
  let nextMaxMm = 0
  let nextMaxChance = 0
  for (const day of body.forecast?.forecastday ?? []) {
    for (const hour of day.hour ?? []) {
      const at = num(hour.time_epoch)
      if (at === null) continue
      const ms = at * 1000
      // From the current hour up to the look-ahead horizon.
      if (ms < nowMs - 3_600_000 || ms > horizon) continue
      nextMaxMm = Math.max(nextMaxMm, num(hour.precip_mm) ?? 0)
      nextMaxChance = Math.max(nextMaxChance, num(hour.chance_of_rain) ?? 0)
    }
  }

  return {
    observedAt: observedEpoch * 1000,
    currentMm,
    condition,
    nextMaxMm: Math.round(nextMaxMm * 10) / 10,
    nextMaxChance: Math.min(100, Math.max(0, Math.round(nextMaxChance))),
  }
}

export type RainPayload = {
  configured: true
  fetchedAt: number
  locations: Record<SensorNodeId, RainReport | null>
}

export function isRainPayload(value: unknown): value is RainPayload {
  if (typeof value !== 'object' || value === null) return false
  const body = value as Record<string, unknown>
  return (
    body.configured === true &&
    typeof body.fetchedAt === 'number' &&
    typeof body.locations === 'object' &&
    body.locations !== null
  )
}
