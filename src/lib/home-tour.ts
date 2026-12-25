/** The guide on the home page: what it says and whether it has been seen. */
import type { DriveStep } from 'driver.js'
import type { Translator } from '@/lib/i18n'
import { seenFlag } from '@/lib/tour-seen'

// The key of the earlier tutorial, so returning players are not interrupted.
export const HOME_TOUR_SEEN_KEY = 'ecosim_onboarding_done'

const seen = seenFlag(HOME_TOUR_SEEN_KEY)
export const hasSeenHomeTour = seen.has
export const markHomeTourSeen = seen.mark

export function homeTourSteps(t: Translator): DriveStep[] {
  return [
    {
      element: '[data-tour="play"]',
      popover: {
        title: t('Mulai dari sini'),
        description: t('Tombol ini membawamu ke misi. Kamu bisa langsung main.'),
      },
    },
    {
      element: '[data-tour="flood"]',
      popover: {
        title: t('Pantau Banjir'),
        description: t('Belajar arti peringatan banjir lewat simulasi.'),
      },
    },
    {
      // Guests only: the step is left out when the roles are not on the page.
      element: '[data-tour="roles"]',
      popover: {
        title: t('Siapa kamu?'),
        description: t('Siswa masuk dengan kode kelas. Guru memakai akun guru. Warga tidak perlu daftar.'),
      },
    },
    {
      element: '[data-tour="modes"]',
      popover: {
        title: t('Mode lain'),
        description: t('Pilih wilayah dan misi lain di sini.'),
      },
    },
    {
      // No element: shown in the middle of the screen.
      popover: {
        title: t('Cara bermain'),
        description: [
          t('1. Selidiki lokasi di peta.'),
          t('2. Pilih tindakan. Dananya terbatas.'),
          t('3. Lihat akibatnya, lalu perbaiki rencanamu.'),
        ].join('<br>'),
      },
    },
  ]
}
