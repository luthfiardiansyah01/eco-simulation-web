import {
  RAIN_LOCATIONS,
  parseWeatherApi,
  type RainPayload,
  type RainReport,
} from '@/lib/flood/rain/weather'
import { SENSOR_NODE_IDS } from '@/lib/flood/types'

/**
 * Server-side relay for WeatherAPI.com rainfall. The key (WEATHERAPI_KEY)
 * stays on the server; the browser only sees the normalized result. Answers
 * are cached in memory for ten minutes so visitors do not use up the quota.
 */
export const dynamic = 'force-dynamic'

const TIMEOUT_MS = 8_000
const CACHE_MS = 10 * 60_000
const RETRY_MS = 60_000

let cache: { at: number; payload: RainPayload } | null = null
let failedAt = 0

const unavailable = () =>
  Response.json({ configured: true, error: 'upstream' }, { status: 502 })

async function fetchLocation(
  key: string,
  lat: number,
  lon: number
): Promise<RainReport | null> {
  const url = new URL('https://api.weatherapi.com/v1/forecast.json')
  url.searchParams.set('key', key)
  url.searchParams.set('q', `${lat},${lon}`)
  url.searchParams.set('days', '2')
  url.searchParams.set('aqi', 'no')
  url.searchParams.set('alerts', 'no')
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return null
    return parseWeatherApi(await response.json(), Date.now())
  } catch {
    // Never include the URL (it holds the key) in anything we log or return.
    return null
  }
}

export async function GET() {
  const key = process.env.WEATHERAPI_KEY
  if (!key) return Response.json({ configured: false })

  const now = Date.now()
  if (cache && now - cache.at < CACHE_MS) return Response.json(cache.payload)
  // Otherwise every visit during an outage would use up the quota.
  if (failedAt && now - failedAt < RETRY_MS) return unavailable()

  const reports = await Promise.all(
    SENSOR_NODE_IDS.map((id) =>
      fetchLocation(key, RAIN_LOCATIONS[id].lat, RAIN_LOCATIONS[id].lon)
    )
  )
  if (reports.every((report) => report === null)) {
    failedAt = now
    return unavailable()
  }

  const locations = {} as RainPayload['locations']
  SENSOR_NODE_IDS.forEach((id, index) => {
    locations[id] = reports[index]
  })
  const payload: RainPayload = { configured: true, fetchedAt: now, locations }
  cache = { at: now, payload }
  return Response.json(payload)
}
