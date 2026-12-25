'use client'

import { useCallback, useEffect, useRef } from 'react'
import { driver, type Driver, type DriveStep } from 'driver.js'
import 'driver.js/dist/driver.css'
import { useI18n } from '@/components/settings/PreferencesProvider'
import type { Translator } from '@/lib/i18n'

type Guide = {
  steps: (t: Translator) => DriveStep[]
  hasSeen: () => boolean
  markSeen: () => void
}

/**
 * Shows the guide on the first visit and returns a function that plays it
 * again. The elements it points at carry a `data-tour` attribute.
 */
export function useGuidedTour({ steps, hasSeen, markSeen }: Guide): () => void {
  const { t } = useI18n()
  const tRef = useRef(t)
  const tour = useRef<Driver | null>(null)

  useEffect(() => {
    tRef.current = t
  })

  const start = useCallback(() => {
    const t = tRef.current
    markSeen()
    tour.current?.destroy()
    tour.current = driver({
      // A step whose target is not on the page is left out.
      steps: steps(t).filter(
        ({ element }) => typeof element !== 'string' || document.querySelector(element)
      ),
      popoverClass: 'vrass-tour',
      animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      // A stray tap next to the popover must not end the guide.
      overlayClickBehavior: 'none',
      // The page behind is only being explained, so it cannot be tapped.
      disableActiveInteraction: true,
      showProgress: true,
      progressText: '{{current}} / {{total}}',
      nextBtnText: t('Lanjut'),
      prevBtnText: t('Kembali'),
      doneBtnText: t('Mengerti'),
      closeBtnLabel: t('Lewati panduan'),
      onPopoverRender: (popover) => {
        // The default is a small "×"; a word is easier to find and to tap.
        popover.closeButton.textContent = t('Lewati')
      },
    })
    tour.current.drive()
  }, [steps, markSeen])

  useEffect(() => {
    // Delayed so the page has settled, and so a remount cancels it unseen.
    const timer = hasSeen() ? undefined : window.setTimeout(start, 400)
    return () => {
      window.clearTimeout(timer)
      tour.current?.destroy()
    }
  }, [start, hasSeen])

  return start
}
