'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/settings/PreferencesProvider'

/**
 * Asks before an unfinished game is left: by the back link, by the browser or
 * phone back button, or by closing and reloading the page.
 *
 * The back button cannot be cancelled, so while a game is unfinished an extra
 * history entry sits on top of the page for it to consume.
 */
export function useExitGuard(active: boolean, exitHref: string) {
  const router = useRouter()
  const { t } = useI18n()
  const [asking, setAsking] = useState<'link' | 'back' | null>(null)
  const activeRef = useRef(active)
  const guarded = useRef(false)
  const leaving = useRef(false)

  useEffect(() => {
    activeRef.current = active
    if (active && !guarded.current) {
      window.history.pushState(null, '')
      guarded.current = true
    }
  }, [active])

  useEffect(() => {
    const onBack = () => {
      if (leaving.current || !guarded.current) return
      guarded.current = false
      if (!activeRef.current) {
        // The game ended after the extra entry was added: pass straight through.
        window.history.back()
        return
      }
      window.history.pushState(null, '')
      guarded.current = true
      setAsking('back')
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (activeRef.current) event.preventDefault()
    }

    window.addEventListener('popstate', onBack)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('popstate', onBack)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [])

  useEffect(() => {
    if (!asking) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAsking(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [asking])

  const leave = () => {
    leaving.current = true
    // Skip the extra entry and this page. A page opened directly has nothing
    // before it, so go to the briefing instead.
    if (asking === 'back' && window.history.length > 2) window.history.go(-2)
    else router.replace(exitHref)
  }

  return {
    /** For the `onNavigate` of the link that leaves the game. */
    onNavigate: (event: { preventDefault: () => void }) => {
      if (!activeRef.current) return
      event.preventDefault()
      setAsking('link')
    },
    dialog: asking && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="exit-title"
          aria-describedby="exit-text"
          className="w-full max-w-xs space-y-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-5 text-center"
        >
          <h2 id="exit-title" className="text-lg font-bold text-foreground">
            {t('Keluar dari permainan?')}
          </h2>
          <p id="exit-text" className="text-base text-foreground">
            {t('Permainan belum selesai. Kalau keluar, kamu mulai dari awal.')}
          </p>
          <button
            autoFocus
            type="button"
            className="min-h-12 w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-bold text-emerald-950"
            onClick={() => setAsking(null)}
          >
            {t('Lanjut Bermain')}
          </button>
          <button
            type="button"
            className="min-h-12 w-full rounded-xl border border-[var(--border-card)] px-4 py-3 text-base font-bold text-foreground"
            onClick={leave}
          >
            {t('Keluar main')}
          </button>
        </div>
      </div>
    ),
  }
}
