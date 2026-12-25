/** The first-visit guide on /flood: what it says and whether it has been seen. */
import type { DriveStep } from 'driver.js'
import type { Translator } from '@/lib/i18n'
import { seenFlag } from '@/lib/tour-seen'

export const TOUR_SEEN_KEY = 'vrass_flood_tour_seen'

const seen = seenFlag(TOUR_SEEN_KEY)
export const hasSeenTour = seen.has
export const markTourSeen = seen.mark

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
