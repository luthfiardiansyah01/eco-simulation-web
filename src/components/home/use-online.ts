'use client'

import { useEffect, useState } from 'react'

/** How often the connection is checked again while the page is visible. */
const CHECK_EVERY_MS = 30_000

/**
 * Whether the app can reach its server. `navigator.onLine` alone stays true on
 * a network without internet, so a small request confirms it. HEAD is not
 * answered by the service worker's cache.
 */
async function reachable(): Promise<boolean> {
  if (!navigator.onLine) return false
  const abort = new AbortController()
  const timer = window.setTimeout(() => abort.abort(), 8000)
  try {
    await fetch('/manifest.json', { method: 'HEAD', cache: 'no-store', signal: abort.signal })
    return true
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(true)

  useEffect(() => {
    let cancelled = false
    let latest = 0
    const check = async () => {
      // Only the newest check counts, so a slow old one cannot undo it.
      const mine = ++latest
      const result = await reachable()
      if (!cancelled && mine === latest) setOnline(result)
    }
    const onChange = () => void check()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void check()
    }, CHECK_EVERY_MS)

    window.addEventListener('online', onChange)
    window.addEventListener('offline', onChange)
    document.addEventListener('visibilitychange', onChange)
    void check()
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('online', onChange)
      window.removeEventListener('offline', onChange)
      document.removeEventListener('visibilitychange', onChange)
    }
  }, [])

  return online
}
