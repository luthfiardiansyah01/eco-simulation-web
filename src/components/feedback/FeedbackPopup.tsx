'use client'

import { useEffect, useRef, useState } from 'react'
import { FeedbackFields } from '@/components/feedback/FeedbackForm'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { feedbackAsked } from '@/lib/feedback-asked'

/** Time to see the result and the celebration first. */
const DELAY_MS = 4000

/** Asks for feedback after a mission is won, one time on this device. */
export default function FeedbackPopup({ when }: { when: boolean }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!when || feedbackAsked.has()) return
    const timer = window.setTimeout(() => {
      // Without a connection it could not be sent, so ask another time.
      if (!navigator.onLine) return
      feedbackAsked.mark()
      setOpen(true)
    }, DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [when])

  useEffect(() => {
    if (!open) return
    // Focus the box, not a button at its foot, so it opens at the first question.
    dialog.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/70 p-3">
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        className="feedback-pop max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="feedback-title" className="text-lg font-bold text-foreground">
            {t('💬 Beri Masukan')}
          </h2>
          {/* At the top, so it can be closed without scrolling. */}
          <button
            type="button"
            aria-label={t('Tutup')}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] text-lg font-bold text-foreground"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>
        <FeedbackFields />
      </div>
    </div>
  )
}
