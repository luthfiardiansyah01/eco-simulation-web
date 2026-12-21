import { isRainPayload, type RainPayload } from './weather'

export type RainFeedState = 'idle' | 'loading' | 'ok' | 'unconfigured' | 'error'

export type RainFeedSnapshot = {
  state: RainFeedState
  data: RainPayload | null
}

const POLL_MS = 10 * 60_000

export type RainFetch = () => Promise<Response>
const defaultFetch: RainFetch = () => fetch('/api/flood/rain', { cache: 'no-store' })

/** Polls the rain relay. Keeps the last good data when a later poll fails. */
export class RainFeed {
  private snapshot: RainFeedSnapshot = { state: 'idle', data: null }
  private listeners = new Set<() => void>()
  private timer: ReturnType<typeof setInterval> | null = null
  private requestId = 0

  constructor(private readonly fetchFeed: RainFetch = defaultFetch) {}

  getSnapshot(): RainFeedSnapshot {
    return this.snapshot
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start(): void {
    if (this.timer) return
    void this.refresh()
    this.timer = setInterval(() => void this.refresh(), POLL_MS)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.requestId += 1
  }

  async refresh(): Promise<void> {
    const id = ++this.requestId
    if (this.snapshot.state === 'idle') this.set({ state: 'loading', data: null })

    let body: unknown
    try {
      body = await (await this.fetchFeed()).json()
    } catch {
      if (id === this.requestId) this.set({ state: 'error', data: this.snapshot.data })
      return
    }
    if (id !== this.requestId) return

    if (typeof body === 'object' && body !== null && (body as { configured?: unknown }).configured === false) {
      this.set({ state: 'unconfigured', data: null })
    } else if (isRainPayload(body)) {
      this.set({ state: 'ok', data: body })
    } else {
      this.set({ state: 'error', data: this.snapshot.data })
    }
  }

  private set(next: RainFeedSnapshot): void {
    this.snapshot = next
    this.listeners.forEach((listener) => listener())
  }
}
