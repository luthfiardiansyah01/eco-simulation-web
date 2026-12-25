/** The first-visit guide on /flood: what it says and whether it has been seen. */
import type { DriveStep } from 'driver.js'
import type { Translator } from '@/lib/i18n'

export const TOUR_SEEN_KEY = 'vrass_flood_tour_seen'

// Storage can be blocked, for example in private browsing. This keeps the tour
// from coming back while the app stays open.
let seenThisVisit = false

export function hasSeenTour(): boolean {
  if (seenThisVisit) return true
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markTourSeen(): void {
  seenThisVisit = true
  try {
    window.localStorage.setItem(TOUR_SEEN_KEY, '1')
  } catch {
    /* remembered for this visit only */
  }
}

export function floodTourSteps(t: Translator): DriveStep[] {
  return [
    {
      element: '[data-tour="alert"]',
      popover: {
        title: t('Status peringatan'),
        description: t('Ini keadaan sungai di hilir, sekarang atau perkiraan. Di mode ini angkanya hanya simulasi.'),
      },
    },
    {
      element: '[data-tour="posts"]',
      popover: {
        title: t('Pos pengamatan'),
        description: t('Tiga pos mengukur air dan hujan. "Tidak tersedia" berarti datanya tidak ada, bukan berarti aman.'),
      },
    },
    {
      element: '[data-tour="controls"]',
      popover: {
        title: t('Kontrol simulasi'),
        description: t('Pilih skenario, lalu tekan Mulai. Tombol Ulang kembali ke awal.'),
      },
    },
    {
      // No element: shown in the middle of the screen.
      popover: {
        title: t('Arti peringatan'),
        description: [
          t('Waspada: air mulai naik. Siapkan tas darurat.'),
          t('Siaga: bersiap mengungsi.'),
          t('Awas: segera ke titik evakuasi.'),
        ].join('<br>'),
      },
    },
  ]
}
