import { LIVE_POLL_MS, LIVE_STALE_AFTER_MS } from '../config'
import type {
  FloodSnapshot,
  LiveFeedStatus,
  SensorHistory,
  SensorSource,
} from '../types'
import { SENSOR_NODE_IDS } from '../types'
import { isLivePayload, toReading, type LivePayload } from './payload'

/** Newest snapshots kept per node. 6 hours at one reading per minute. */
const LIVE_HISTORY_LIMIT = 360

export type LiveFetch = () => Promise<Response>

const defaultFetch: LiveFetch = () => fetch('/api/flood/live', { cache: 'no-store' })

/**
 * Official data through the server relay. It implements the same interface as
 * the simulator, so the monitor does not care which one it is reading.
 */
export class LiveSensorSource implements SensorSource {
  readonly kind = 'live' as const

  private snapshot: FloodSnapshot | null = null
  private status: LiveFeedStatus = { state: 'idle', updatedAt: null }
  private history: SensorHistory = { upstream: [], midstream: [], downstream: [] }
  private timer: ReturnType<typeof setInterval> | null = null
  private listeners = new Set<(snapshot: FloodSnapshot) => void>()
  private statusListeners = new Set<() => void>()
  private requestId = 0

  constructor(
    private readonly fetchFeed: LiveFetch = defaultFetch,
    private readonly now: () => number = Date.now
  ) {}

  getSnapshot(): FloodSnapshot | null {
    return this.snapshot
  }

  getStatus(): LiveFeedStatus {
    return this.status
  }

  subscribe(listener: (snapshot: FloodSnapshot) => void): () => void {
    this.listeners.add(listener)
    if (this.snapshot) listener(this.snapshot)
    return () => {
      this.listeners.delete(listener)
    }
  }

  subscribeStatus(listener: () => void): () => void {
    this.statusListeners.add(listener)
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  start(): void {
    if (this.timer) return
    void this.refresh()
    this.timer = setInterval(() => void this.refresh(), LIVE_POLL_MS)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    // Ignore any request still in flight.
    this.requestId += 1
  }

  async refresh(): Promise<void> {
    const id = ++this.requestId
    if (this.status.state === 'idle') this.setStatus('loading', null)

    let body: unknown
    try {
      const response = await this.fetchFeed()
      body = await response.json()
    } catch {
      if (id === this.requestId) this.fail('error')
      return
    }
    if (id !== this.requestId) return

    const record = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
    if (record.configured === false) {
      this.fail('unconfigured')
      return
    }
    if (!isLivePayload(record)) {
      this.fail('error')
      return
    }
    this.apply(record)
  }

  private apply(payload: LivePayload): void {
    const isNew = this.snapshot?.timestamp !== payload.updatedAt
    if (isNew) {
      const readings = {} as FloodSnapshot['readings']
      for (const nodeId of SENSOR_NODE_IDS) {
        const reading = toReading(nodeId, payload.posts[nodeId], payload.updatedAt)
        readings[nodeId] = reading
        if (reading.quality !== 'missing') {
          this.history[nodeId] = [...this.history[nodeId], reading].slice(-LIVE_HISTORY_LIMIT)
        }
      }
      this.snapshot = {
        timestamp: payload.updatedAt,
        readings,
        history: {
          upstream: this.history.upstream,
          midstream: this.history.midstream,
          downstream: this.history.downstream,
        },
      }
    }

    const stale = this.now() - payload.updatedAt > LIVE_STALE_AFTER_MS
    this.setStatus(stale ? 'stale' : 'ok', payload.updatedAt)
    if (isNew && this.snapshot) {
      const snapshot = this.snapshot
      this.listeners.forEach((listener) => listener(snapshot))
    }
  }

  private fail(state: 'error' | 'unconfigured'): void {
    // Keep the last readings, but never present them as current.
    this.setStatus(state, this.status.updatedAt)
  }

  private setStatus(state: LiveFeedStatus['state'], updatedAt: number | null): void {
    if (this.status.state === state && this.status.updatedAt === updatedAt) return
    this.status = { state, updatedAt }
    this.statusListeners.forEach((listener) => listener())
  }
}
