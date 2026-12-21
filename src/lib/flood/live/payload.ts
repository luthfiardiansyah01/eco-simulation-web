import type { AlertLevel, SensorNodeId, SensorReading } from '../types'
import { SENSOR_NODE_IDS } from '../types'

/**
 * The contract between the server route and the browser, and the one place
 * that knows what a data provider sends. If the provider's format differs from
 * `ProviderPayload`, only `parseProviderPayload` needs to change.
 *
 * ProviderPayload:
 *   {
 *     "updatedAt": "2026-12-21T07:00:00Z" | 1766300400000,
 *     "posts": [
 *       { "id": "katulampa", "waterLevelCm": 40, "rainfallMmH": 0,
 *         "weather": "G", "status": "siaga4" }
 *     ]
 *   }
 * `rainfallMmH` and `weather` are optional, but at least one should be given.
 */

/** Which provider post feeds which node of the monitor. */
export const LIVE_POST_IDS: Record<SensorNodeId, string> = {
  upstream: 'katulampa',
  midstream: 'depok',
  downstream: 'manggarai',
}

/** Proper names of the posts, shown instead of the demo node names. */
export const LIVE_POST_LABELS: Record<SensorNodeId, { label: string; place: string }> = {
  upstream: { label: 'Bendung Katulampa', place: 'Bogor (hulu)' },
  midstream: { label: 'Pos Depok', place: 'Depok (tengah)' },
  downstream: { label: 'Pintu Air Manggarai', place: 'Jakarta (hilir)' },
}

/** Official status names to the monitor's alert levels. */
const STATUS_TO_LEVEL: Record<string, AlertLevel> = {
  siaga4: 'normal',
  normal: 'normal',
  siaga3: 'waspada',
  waspada: 'waspada',
  siaga2: 'siaga',
  siaga: 'siaga',
  siaga1: 'awas',
  awas: 'awas',
  bahaya: 'awas',
}

/** Weather codes used on public water-level boards. */
const RAINY_WEATHER = new Set(['G', 'H'])
const KNOWN_WEATHER = new Set(['T', 'MT', 'M', 'G', 'H'])

export type LivePost = {
  waterLevelCm: number
  rainfallMmH: number | null
  raining: boolean | null
  status: AlertLevel
}

export type LivePayload = {
  /** Milliseconds since the Unix epoch. */
  updatedAt: number
  /** A node is `null` when the provider sent no usable post for it. */
  posts: Record<SensorNodeId, LivePost | null>
}

export function normalizeStatus(value: unknown): AlertLevel | null {
  if (typeof value !== 'string') return null
  const key = value.toLowerCase().replace(/[^a-z0-9]/g, '')
  return STATUS_TO_LEVEL[key] ?? null
}

function parseTime(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value
  if (typeof value === 'string') {
    const ms = Date.parse(value)
    if (Number.isFinite(ms)) return ms
  }
  return null
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function parsePost(raw: unknown): LivePost | null {
  if (typeof raw !== 'object' || raw === null) return null
  const post = raw as Record<string, unknown>
  const waterLevelCm = finite(post.waterLevelCm)
  const status = normalizeStatus(post.status)
  // Without a level and an official status the post cannot be shown honestly.
  if (waterLevelCm === null || status === null) return null

  const rainfallMmH = finite(post.rainfallMmH)
  const weather =
    typeof post.weather === 'string' ? post.weather.toUpperCase() : null
  let raining: boolean | null = null
  if (weather !== null && KNOWN_WEATHER.has(weather)) {
    raining = RAINY_WEATHER.has(weather)
  }
  return {
    waterLevelCm,
    rainfallMmH: rainfallMmH !== null && rainfallMmH >= 0 ? rainfallMmH : null,
    raining,
    status,
  }
}

/** Reads a provider payload. Returns `null` when it is unusable as a whole. */
export function parseProviderPayload(json: unknown): LivePayload | null {
  if (typeof json !== 'object' || json === null) return null
  const body = json as Record<string, unknown>
  const updatedAt = parseTime(body.updatedAt)
  if (updatedAt === null || !Array.isArray(body.posts)) return null

  const byId = new Map<string, unknown>()
  for (const entry of body.posts) {
    if (typeof entry === 'object' && entry !== null) {
      const id = (entry as Record<string, unknown>).id
      if (typeof id === 'string') byId.set(id.toLowerCase(), entry)
    }
  }

  const posts = {} as Record<SensorNodeId, LivePost | null>
  for (const nodeId of SENSOR_NODE_IDS) {
    posts[nodeId] = parsePost(byId.get(LIVE_POST_IDS[nodeId]))
  }
  return { updatedAt, posts }
}

/** Checks the payload that the route sends to the browser. */
export function isLivePayload(value: unknown): value is LivePayload {
  if (typeof value !== 'object' || value === null) return false
  const body = value as Record<string, unknown>
  if (typeof body.updatedAt !== 'number' || typeof body.posts !== 'object' || body.posts === null) {
    return false
  }
  const posts = body.posts as Record<string, unknown>
  return SENSOR_NODE_IDS.every((id) => id in posts)
}

/** Turns one post into the reading shape the monitor already understands. */
export function toReading(
  nodeId: SensorNodeId,
  post: LivePost | null,
  timestamp: number
): SensorReading {
  if (post === null) {
    return {
      nodeId,
      timestamp,
      waterLevelCm: 0,
      rainfallMmH: 0,
      quality: 'missing',
      rainfallReported: false,
    }
  }
  return {
    nodeId,
    timestamp,
    waterLevelCm: post.waterLevelCm,
    rainfallMmH: post.rainfallMmH ?? 0,
    quality: 'ok',
    status: post.status,
    raining: post.raining ?? undefined,
    rainfallReported: post.rainfallMmH !== null,
  }
}
