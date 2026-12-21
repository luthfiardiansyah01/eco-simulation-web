import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RainFeed } from '@/lib/flood/rain/rain-feed'
import { parseWeatherApi } from '@/lib/flood/rain/weather'

const NOW = Date.UTC(2026, 11, 21, 7, 30, 0)
const hourEpoch = (h: number) => Math.floor(NOW / 1000) + h * 3600

function weather(extra: Record<string, unknown> = {}) {
  return {
    current: {
      last_updated_epoch: Math.floor(NOW / 1000) - 300,
      precip_mm: 1.2,
      condition: { text: 'Light rain' },
    },
    forecast: {
      forecastday: [
        {
          hour: [
            { time_epoch: hourEpoch(-3), precip_mm: 9, chance_of_rain: 99 },
            { time_epoch: hourEpoch(1), precip_mm: 2.46, chance_of_rain: 70 },
            { time_epoch: hourEpoch(3), precip_mm: 0.5, chance_of_rain: 85 },
            { time_epoch: hourEpoch(8), precip_mm: 20, chance_of_rain: 100 },
          ],
        },
      ],
    },
    ...extra,
  }
}

describe('parseWeatherApi', () => {
  it('reads the current observation and the next hours only', () => {
    const report = parseWeatherApi(weather(), NOW)!
    expect(report.currentMm).toBe(1.2)
    expect(report.condition).toBe('Light rain')
    expect(report.observedAt).toBe(NOW - 300_000)
    // The hour 3 hours ago and the hour 8 hours ahead are outside the window.
    expect(report.nextMaxMm).toBe(2.5)
    expect(report.nextMaxChance).toBe(85)
  })

  it('works without forecast hours', () => {
    const report = parseWeatherApi({ current: weather().current }, NOW)!
    expect(report.nextMaxMm).toBe(0)
    expect(report.nextMaxChance).toBe(0)
  })

  it('rejects unusable responses', () => {
    expect(parseWeatherApi(null, NOW)).toBeNull()
    expect(parseWeatherApi({}, NOW)).toBeNull()
    expect(parseWeatherApi({ current: { precip_mm: 'x' } }, NOW)).toBeNull()
    expect(parseWeatherApi({ current: { precip_mm: -1, last_updated_epoch: 1 } }, NOW)).toBeNull()
    expect(parseWeatherApi({ error: { code: 2008, message: 'API key disabled' } }, NOW)).toBeNull()
  })
})

describe('GET /api/flood/rain', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('reports configured:false without a key', async () => {
    vi.stubEnv('WEATHERAPI_KEY', '')
    const { GET } = await import('@/app/api/flood/rain/route')
    expect(await (await GET()).json()).toEqual({ configured: false })
  })

  it('asks WeatherAPI for the three posts, hides the key, and caches for ten minutes', async () => {
    vi.stubEnv('WEATHERAPI_KEY', 'k-test-123')
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(JSON.stringify(weather())))
    const { GET } = await import('@/app/api/flood/rain/route')

    const first = await (await GET()).json()
    expect(spy).toHaveBeenCalledTimes(3)
    const urls = spy.mock.calls.map((call) => String(call[0]))
    expect(urls.every((u) => u.startsWith('https://api.weatherapi.com/v1/forecast.json?'))).toBe(true)
    expect(urls[0]).toContain('q=-6.6337%2C106.8369')
    expect(JSON.stringify(first)).not.toContain('k-test-123')
    expect(first.locations.downstream.currentMm).toBe(1.2)

    await GET()
    expect(spy).toHaveBeenCalledTimes(3)

    vi.setSystemTime(NOW + 11 * 60_000)
    await GET()
    expect(spy).toHaveBeenCalledTimes(6)
  })

  it('keeps working when one post fails and answers 502 when all fail', async () => {
    vi.stubEnv('WEATHERAPI_KEY', 'k-test-123')
    const spy = vi.spyOn(globalThis, 'fetch')
    spy
      .mockResolvedValueOnce(new Response(JSON.stringify(weather())))
      .mockResolvedValueOnce(new Response('x', { status: 401 }))
      .mockRejectedValueOnce(new Error('timeout'))
    const { GET } = await import('@/app/api/flood/rain/route')
    const partial = await (await GET()).json()
    expect(partial.locations.upstream).not.toBeNull()
    expect(partial.locations.midstream).toBeNull()
    expect(partial.locations.downstream).toBeNull()

    vi.resetModules()
    spy.mockReset()
    spy.mockResolvedValue(new Response('x', { status: 403 }))
    const fresh = await import('@/app/api/flood/rain/route')
    const failed = await fresh.GET()
    expect(failed.status).toBe(502)
    expect(JSON.stringify(await failed.json())).not.toContain('k-test-123')
  })
})

describe('RainFeed', () => {
  const payload = { configured: true, fetchedAt: NOW, locations: { upstream: null, midstream: null, downstream: null } }

  it('reports unconfigured, ok, and keeps old data on a later error', async () => {
    const bodies: unknown[] = [{ configured: false }, payload, new Error('offline')]
    let call = 0
    const feed = new RainFeed(async () => {
      const body = bodies[call++]
      if (body instanceof Error) throw body
      return new Response(JSON.stringify(body))
    })
    await feed.refresh()
    expect(feed.getSnapshot().state).toBe('unconfigured')
    await feed.refresh()
    expect(feed.getSnapshot().state).toBe('ok')
    await feed.refresh()
    expect(feed.getSnapshot().state).toBe('error')
    expect(feed.getSnapshot().data).toEqual(payload)
  })
})
