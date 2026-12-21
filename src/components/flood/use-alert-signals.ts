'use client'

import { useEffect, useRef } from 'react'
import { useSound } from '@/components/audio/SoundProvider'
import { ALERT_CONTENT, alertRank } from '@/lib/flood/alerts'
import type { AlertLevel } from '@/lib/flood/types'

/**
 * Plays the alert sound and vibrates, but only when the level goes up, never
 * on a refresh or when the level stays the same.
 */
export function useAlertSignals(level: AlertLevel, vibrationOn: boolean): void {
  const { play } = useSound()
  const previousRank = useRef(0)
  const timeouts = useRef<number[]>([])

  useEffect(() => {
    const rank = alertRank(level)
    const risen = rank > previousRank.current
    previousRank.current = rank
    if (!risen || rank === 0) return

    const content = ALERT_CONTENT[level]
    for (let i = 0; i < content.soundRepeats; i += 1) {
      const id = window.setTimeout(
        () => play(level === 'waspada' ? 'water' : 'error'),
        i * 520
      )
      timeouts.current.push(id)
    }
    if (
      vibrationOn &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(content.vibration)
    }
  }, [level, play, vibrationOn])

  useEffect(() => {
    const pending = timeouts.current
    return () => {
      pending.forEach((id) => window.clearTimeout(id))
    }
  }, [])
}
