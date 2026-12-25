'use client'

import { useCallback, useEffect, useRef } from 'react'
import { driver, type Driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { floodTourSteps, hasSeenTour, markTourSeen } from '@/lib/flood/tour'

/**
 * Shows the guide on the first visit and returns a function that plays it
 * again. The elements it points at carry a `data-tour` attribute.
 */
export function useFloodTour(): () => void {
  const { t } = useI18n()
  const tRef = useRef(t)
  const tour = useRef<Driver | null>(null)

  useEffect(() => {
    tRef.current = t
  })

  const start = useCallback(() => {
    const t = tRef.current
    markTourSeen()
    tour.current?.destroy()
    tour.current = driver({
      steps: floodTourSteps(t),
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
  }, [])

  useEffect(() => {
    // Delayed so the page has settled, and so a remount cancels it unseen.
    const timer = hasSeenTour() ? undefined : window.setTimeout(start, 400)
    return () => {
      window.clearTimeout(timer)
      tour.current?.destroy()
    }
  }, [start])

  return start
}
