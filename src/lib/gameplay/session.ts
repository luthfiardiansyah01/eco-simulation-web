import { ACTION_COSTS } from './actions'
import type { Difficulty } from './difficulty'
import type { GameAction } from '@/types'

/** Free actions stop being recorded here, so spamming them cannot void an attempt. */
export const FREE_ACTION_RECORD_LIMIT = 500

export type AttemptRecord = {
  id: string
  regionId: string
  level: number
  difficulty: Difficulty
  actions: GameAction[]
  durationSeconds: number
}

export function newAttemptId(): string {
  // randomUUID is missing on plain-http LAN addresses used for phone testing.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16)
  )
}

/** Collects the actions of one play-through, to be verified by the server. */
export function createAttemptTracker(
  regionId: string,
  level: number,
  difficulty: Difficulty,
  now: () => number = Date.now
) {
  let id = newAttemptId()
  let actions: GameAction[] = []
  let startedAt = 0
  let closed = false

  return {
    record(action: GameAction) {
      if (closed) return
      const free = !ACTION_COSTS[action].credits && !ACTION_COSTS[action].energy
      if (free && actions.length >= FREE_ACTION_RECORD_LIMIT) return
      if (actions.length === 0) startedAt = now()
      actions.push(action)
    },
    /** Ends the attempt. Returns `null` if it is empty or already ended. */
    close(): AttemptRecord | null {
      if (closed || actions.length === 0) return null
      closed = true
      return {
        id,
        regionId,
        level,
        difficulty,
        actions: [...actions],
        durationSeconds: Math.max(0, Math.round((now() - startedAt) / 1000)),
      }
    },
    restart() {
      id = newAttemptId()
      actions = []
      closed = false
    },
  }
}
