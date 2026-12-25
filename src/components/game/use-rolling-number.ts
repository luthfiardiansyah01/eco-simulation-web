'use client'

import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '@/components/settings/use-reduced-motion'
import { tween } from '@/lib/tween'

/** Counts from the previous number to the new one, for display only. */
export function useRollingNumber(value: number, duration = 700): number {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(value)
  const latest = useRef(value)

  useEffect(() => {
    const from = latest.current
    if (reduced || from === value) {
      latest.current = value
      // Also catches a count that was cut short by the change.
      const frame = requestAnimationFrame(() => setShown(value))
      return () => cancelAnimationFrame(frame)
    }

    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      latest.current = Math.round(tween(from, value, now - start, duration))
      setShown(latest.current)
      if (latest.current !== value) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, reduced, duration])

  return reduced ? value : shown
}
