'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/settings/PreferencesProvider'

/** What leaving now would throw away. */
export type ExitRisk = 'unfinished' | 'unsaved'

const MESSAGES: Record<ExitRisk, { title: string; text: string; stay: string; leave: string }> = {
  unfinished: {
    title: 'Keluar dari permainan?',
    text: 'Permainan belum selesai. Kalau keluar, kamu mulai dari awal.',
    stay: 'Lanjut Bermain',
    leave: 'Keluar main',
  },
  unsaved: {
    title: 'Kemenangan belum tersimpan',
    text: 'Kalau keluar sekarang, kemenanganmu hilang. Coba simpan lagi dulu.',
    stay: 'Tetap di sini',
    leave: 'Keluar tanpa menyimpan',
  },
}

/** Where the player was going: a link, the back button, or an action on the page. */
type Pending = { kind: 'link'; href: string } | { kind: 'back' } | { kind: 'action'; run: () => void }

/**
 * Asks before a game is left while something would be lost: by a link, by the
 * browser or phone back button, or by closing and reloading the page.
 *
 * The back button cannot be cancelled, so while there is something to lose an
 * extra history entry sits on top of the page for it to consume.
 */
export function useExitGuard(risk: ExitRisk | null, backHref: string) {
  const active = risk !== null
  const router = useRouter()
  const { t } = useI18n()
  const [asking, setAsking] = useState<Pending | null>(null)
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
        // Nothing left to lose since the extra entry was added: pass straight through.
        window.history.back()
        return
      }
      window.history.pushState(null, '')
      guarded.current = true
      setAsking({ kind: 'back' })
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
    if (!asking) return
    setAsking(null)
    if (asking.kind === 'action') {
      asking.run()
      return
    }
    leaving.current = true
    if (asking.kind === 'link') router.replace(asking.href)
    // Skip the extra entry and this page. A page opened directly has nothing
    // before it, so go to the briefing instead.
    else if (window.history.length > 2) window.history.go(-2)
    else router.replace(backHref)
  }

  // Closes by itself if a retry saves the game while the question is open.
  const message = risk && asking ? MESSAGES[risk] : null

  return {
    /** For the `onNavigate` of a link that leaves the game. */
    onNavigate: (href: string) => (event: { preventDefault: () => void }) => {
      if (!activeRef.current) return
      event.preventDefault()
      setAsking({ kind: 'link', href })
    },
    /** Run something that discards the game, asking first if it would lose anything. */
    confirm: (run: () => void) => {
      if (activeRef.current) setAsking({ kind: 'action', run })
      else run()
    },
    dialog: message && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="exit-title"
          aria-describedby="exit-text"
          className="w-full max-w-xs space-y-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-5 text-center"
        >
          <h2 id="exit-title" className="text-lg font-bold text-foreground">
            {t(message.title)}
          </h2>
          <p id="exit-text" className="text-base text-foreground">
            {t(message.text)}
          </p>
          <button
            autoFocus
            type="button"
            className="min-h-12 w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-bold text-emerald-950"
            onClick={() => setAsking(null)}
          >
            {t(message.stay)}
          </button>
          <button
            type="button"
            className="min-h-12 w-full rounded-xl border border-[var(--border-card)] px-4 py-3 text-base font-bold text-foreground"
            onClick={leave}
          >
            {t(message.leave)}
          </button>
        </div>
      </div>
    ),
  }
}
