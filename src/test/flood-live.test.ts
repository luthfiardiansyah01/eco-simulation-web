import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/flood/live/route'
import { alertEvents, communityAlert, levelOf } from '@/lib/flood/alerts'
import { LIVE_POLL_MS, LIVE_STALE_AFTER_MS } from '@/lib/flood/config'
import { LiveSensorSource } from '@/lib/flood/live/live-source'
import {
  isLivePayload,
  normalizeStatus,
  parseProviderPayload,
} from '@/lib/flood/live/payload'
import type { Forecast } from '@/lib/flood/types'

const NOW = Date.UTC(2026, 11, 21, 7, 0, 0)

function provider(overrides: Record<string, unknown> = {}) {
  return {
    updatedAt: new Date(NOW).toISOString(),
    posts: [
      { id: 'majalaya', waterLevelCm: 40, weather: 'G', status: 'Siaga 4' },
      { id: 'sapan', waterLevelCm: 220, rainfallMmH: 3.5, status: 'siaga3' },
      { id: 'dayeuhkolot', waterLevelCm: 670, weather: 'M', status: 'siaga2' },
    ],
    ...overrides,
  }
}

const NO_FORECAST = { status: 'none' } as Forecast

describe('provider payload', () => {
  it('maps official statuses to alert levels', () => {
    expect(normalizeStatus('Siaga 4')).toBe('normal')
    expect(normalizeStatus('siaga3')).toBe('waspada')
    expect(normalizeStatus('SIAGA-2')).toBe('siaga')
    expect(normalizeStatus('Siaga 1')).toBe('awas')
    expect(normalizeStatus('???')).toBeNull()
    expect(normalizeStatus(4)).toBeNull()
  })

  it('reads posts, weather codes and rainfall', () => {
    const payload = parseProviderPayload(provider())!
    expect(payload.updatedAt).toBe(NOW)
    expect(payload.posts.upstream).toEqual({
      waterLevelCm: 40,
      rainfallMmH: null,
      raining: true,
      status: 'normal',
    })
    expect(payload.posts.midstream?.rainfallMmH).toBe(3.5)
    expect(payload.posts.downstream?.raining).toBe(false)
    expect(payload.posts.downstream?.status).toBe('siaga')
  })

  it('leaves a post out when level or status is unusable', () => {
    const payload = parseProviderPayload(
      provider({
        posts: [
          { id: 'majalaya', waterLevelCm: 'x', status: 'siaga4' },
          { id: 'sapan', waterLevelCm: 100 },
          { id: 'dayeuhkolot', waterLevelCm: 700, status: 'siaga1' },
        ],
      })
    )!
    expect(payload.posts.upstream).toBeNull()
    expect(payload.posts.midstream).toBeNull()
    expect(payload.posts.downstream?.status).toBe('awas')
  })

  it('rejects payloads without a time or a post list', () => {
    expect(parseProviderPayload(null)).toBeNull()
    expect(parseProviderPayload({ posts: [] })).toBeNull()
    expect(parseProviderPayload({ updatedAt: 'not a date', posts: [] })).toBeNull()
    expect(parseProviderPayload({ updatedAt: NOW })).toBeNull()
  })

  it('uses the provider status, not the demo thresholds', () => {
    const payload = parseProviderPayload(provider())!
    expect(isLivePayload(payload)).toBe(true)
    // 670 cm would be far above the demo "awas" line of 360 cm.
    const snapshot = {
      timestamp: NOW,
      readings: {
        upstream: { nodeId: 'upstream', timestamp: NOW, waterLevelCm: 40, rainfallMmH: 0, quality: 'ok', status: 'normal' },
        midstream: { nodeId: 'midstream', timestamp: NOW, waterLevelCm: 220, rainfallMmH: 0, quality: 'ok', status: 'waspada' },
        downstream: { nodeId: 'downstream', timestamp: NOW, waterLevelCm: 670, rainfallMmH: 0, quality: 'ok', status: 'siaga' },
      },
      history: { upstream: [], midstream: [], downstream: [] },
    } as const
    expect(levelOf(snapshot.readings.downstream)).toBe('siaga')
    expect(communityAlert(snapshot as never, NO_FORECAST).level).toBe('siaga')
  })
})

describe('LiveSensorSource', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  function feed(bodies: unknown[]) {
    let call = 0
    return vi.fn(async () => {
      const body = bodies[Math.min(call, bodies.length - 1)]
      call += 1
      if (body instanceof Error) throw body
      return new Response(JSON.stringify(body))
    })
  }

  const ok = (updatedAt: number, level = 'siaga4') => ({
    configured: true,
    ...parseProviderPayload(
      provider({
        updatedAt,
        posts: [
          { id: 'majalaya', waterLevelCm: 40, weather: 'T', status: 'siaga4' },
          { id: 'sapan', waterLevelCm: 100, weather: 'T', status: 'siaga4' },
          { id: 'dayeuhkolot', waterLevelCm: 600, weather: 'T', status: level },
        ],
      })
    )!,
  })

  it('reports an unconfigured feed without inventing data', async () => {
    const source = new LiveSensorSource(feed([{ configured: false }]), () => NOW)
    await source.refresh()
    expect(source.getStatus().state).toBe('unconfigured')
    expect(source.getSnapshot()).toBeNull()
  })

  it('loads readings and marks them ok', async () => {
    const source = new LiveSensorSource(feed([ok(NOW, 'siaga3')]), () => NOW)
    await source.refresh()
    expect(source.getStatus()).toEqual({ state: 'ok', updatedAt: NOW })
    const snapshot = source.getSnapshot()!
    expect(levelOf(snapshot.readings.downstream)).toBe('waspada')
    expect(snapshot.readings.upstream.rainfallReported).toBe(false)
  })

  it('marks old data as stale', async () => {
    const old = NOW - LIVE_STALE_AFTER_MS - 60_000
    const source = new LiveSensorSource(feed([ok(old)]), () => NOW)
    await source.refresh()
    expect(source.getStatus().state).toBe('stale')
  })

  it('keeps the last data but reports an error when a later poll fails', async () => {
    const source = new LiveSensorSource(feed([ok(NOW), new Error('offline')]), () => NOW)
    await source.refresh()
    await source.refresh()
    expect(source.getStatus()).toEqual({ state: 'error', updatedAt: NOW })
    expect(source.getSnapshot()).not.toBeNull()
  })

  it('does not duplicate history when the provider has no new data', async () => {
    const source = new LiveSensorSource(feed([ok(NOW), ok(NOW)]), () => NOW)
    await source.refresh()
    await source.refresh()
    expect(source.getSnapshot()!.history.downstream).toHaveLength(1)
  })

  it('polls on a timer, stops on stop(), and tells listeners about new data', async () => {
    const fetchFeed = feed([ok(NOW), ok(NOW + 60_000, 'siaga2')])
    const source = new LiveSensorSource(fetchFeed, () => NOW + 60_000)
    const seen: number[] = []
    source.subscribe((snapshot) => seen.push(snapshot.timestamp))
    source.start()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(LIVE_POLL_MS)
    expect(fetchFeed).toHaveBeenCalledTimes(2)
    expect(seen).toEqual([NOW, NOW + 60_000])
    source.stop()
    await vi.advanceTimersByTimeAsync(LIVE_POLL_MS * 3)
    expect(fetchFeed).toHaveBeenCalledTimes(2)
  })

  it('treats the first live reading as a baseline, not as a change', async () => {
    const source = new LiveSensorSource(feed([ok(NOW, 'siaga2')]), () => NOW)
    await source.refresh()
    const history = source.getSnapshot()!.history
    expect(alertEvents(history, 8, true)).toEqual([])
    expect(alertEvents(history, 8, false).length).toBeGreaterThan(0)
  })
})

describe('GET /api/flood/live', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('reports configured:false without an address', async () => {
    vi.stubEnv('FLOOD_LIVE_URL', '')
    expect(await (await GET()).json()).toEqual({ configured: false })
  })

  it('refuses a non-https address', async () => {
    vi.stubEnv('FLOOD_LIVE_URL', 'http://example.test/data')
    expect(await (await GET()).json()).toEqual({ configured: false })
  })

  it('relays and normalizes provider data, sending the token only to the provider', async () => {
    vi.stubEnv('FLOOD_LIVE_URL', 'https://example.test/data')
    vi.stubEnv('FLOOD_LIVE_TOKEN', 'secret')
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(provider())))
    const response = await GET()
    const body = await response.json()
    expect(body.configured).toBe(true)
    expect(body.updatedAt).toBe(NOW)
    expect(body.posts.downstream.status).toBe('siaga')
    expect(JSON.stringify(body)).not.toContain('secret')
    const init = spy.mock.calls[0][1] as RequestInit
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret')
  })

  it('answers 502 when the provider fails or sends an unusable format', async () => {
    vi.stubEnv('FLOOD_LIVE_URL', 'https://example.test/data')
    const spy = vi.spyOn(globalThis, 'fetch')
    spy.mockResolvedValueOnce(new Response('nope', { status: 500 }))
    expect((await GET()).status).toBe(502)
    spy.mockResolvedValueOnce(new Response(JSON.stringify({ hello: 1 })))
    expect((await GET()).status).toBe(502)
    spy.mockRejectedValueOnce(new Error('timeout'))
    expect((await GET()).status).toBe(502)
  })
})
