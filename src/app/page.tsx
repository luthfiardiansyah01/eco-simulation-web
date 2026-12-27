'use client'

import { useState } from 'react'
import SoundLink from '@/components/audio/SoundLink'
import { useSound } from '@/components/audio/SoundProvider'
import { useHomeUser } from '@/components/home/use-home-state'
import { useOnline } from '@/components/home/use-online'
import RoleCharacter from '@/components/ui/RoleCharacter'
import RiverScene from '@/components/ui/RiverScene'
import AuthButton from '@/components/layout/AuthButton'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { useGuidedTour } from '@/components/ui/use-guided-tour'
import { hasSeenHomeTour, homeTourSteps, markHomeTourSeen } from '@/lib/home-tour'
import { localizeMission } from '@/lib/i18n-content'
import { pressEffect } from '@/lib/press-effect'

/** A new player goes straight to the first mission: no region or mode to pick. */
const FIRST_MISSION = '/briefing/west-java/1'

const ROLES = [
  { title: 'Siswa', hint: 'Pakai kode kelas', character: 'student', href: '/student-login' },
  { title: 'Guru', hint: 'Masuk akun guru', character: 'teacher', href: '/login' },
  { title: 'Warga', hint: 'Tanpa daftar', character: 'resident', href: '/flood' },
] as const

const card =
  'rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]/70 text-foreground'
const small =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-card)] px-4 text-sm font-semibold text-foreground'

/** Room for a notch and the navigation bar. Capacitor sets the variables. */
const SAFE_AREA = {
  paddingTop: 'calc(1.5rem + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))',
  paddingBottom: 'calc(1.5rem + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))',
  paddingLeft: 'calc(1.25rem + var(--safe-area-inset-left, env(safe-area-inset-left, 0px)))',
  paddingRight: 'calc(1.25rem + var(--safe-area-inset-right, env(safe-area-inset-right, 0px)))',
}

export default function Home() {
  const { play } = useSound()
  const { t, language } = useI18n()
  const { signedIn, resume } = useHomeUser()
  const online = useOnline()
  const [showModes, setShowModes] = useState(false)
  // Shows itself on the first visit only.
  const startTour = useGuidedTour({
    steps: homeTourSteps,
    hasSeen: hasSeenHomeTour,
    markSeen: markHomeTourSeen,
  })

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden"
      style={SAFE_AREA}
      onPointerDown={pressEffect}
    >
      {/* Decorative background circles */}
      <div className="drift pointer-events-none absolute left-[-80px] top-[-80px] h-64 w-64 rounded-full bg-[var(--decor-green)] blur-3xl" />
      <div className="drift drift-back pointer-events-none absolute bottom-[-80px] right-[-80px] h-64 w-64 rounded-full bg-[var(--decor-teal)] blur-3xl" />

      <div className="rise-in relative z-10 w-full max-w-md space-y-4">
        <header className="space-y-2 text-center">
          <RiverScene className="h-32" />
          <h1 className="shimmer-text text-3xl font-bold tracking-wide">
            <span aria-hidden="true">🌿 </span>
            VRASS
          </h1>
          <p className="text-sm text-[var(--text-muted)]">{t('Simulasi Ekosistem Sungai')}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 [&_a]:min-h-11 [&_button]:min-h-11">
            <span
              role="status"
              data-testid="connection"
              className={`badge ${online ? 'badge-green' : 'badge-red'}`}
            >
              ● {online ? t('Online') : t('Offline')}
            </span>
            {signedIn && <AuthButton />}
          </div>
          {!online && (
            <p className="text-sm text-amber-400">
              {t('Tidak ada internet. Sambungkan dulu agar permainan dan data bisa dimuat.')}
            </p>
          )}
        </header>

        {/* The one main choice, then the second one. */}
        <SoundLink
          href={resume ? `/briefing/${resume.mission.regionId}/${resume.mission.level}` : FIRST_MISSION}
          sound="start"
          data-tour="play"
          data-press
          className="eco-btn-primary flex min-h-16 w-full flex-col items-center justify-center px-4 py-3 text-center"
        >
          <span className="text-xl font-bold">
            {resume ? t('▶ Lanjutkan') : t('▶ Mulai Bermain')}
          </span>
          {resume && (
            <span className="text-sm font-normal">
              {resume.allDone ? `${t('Main lagi')}: ` : ''}
              {localizeMission(resume.mission, language).title}
            </span>
          )}
        </SoundLink>
        {!signedIn && (
          <p className="text-center text-sm text-[var(--text-muted)]">
            {t('Bisa langsung main, tanpa daftar.')}
          </p>
        )}

        <SoundLink
          href="/flood"
          data-tour="flood"
          data-press
          className={`${card} flex min-h-14 w-full flex-col items-center justify-center px-4 py-2 text-center`}
        >
          <span className="text-lg font-bold">{t('🌊 Pantau Banjir')}</span>
          <span className="text-xs text-[var(--text-muted)]">{t('Simulasi untuk belajar')}</span>
        </SoundLink>

        {!signedIn && (
          <nav aria-label={t('Siapa kamu?')} data-tour="roles" className="space-y-2">
            <p className="text-center text-sm font-semibold text-foreground">{t('Siapa kamu?')}</p>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map((role) => (
                <SoundLink
                  key={role.title}
                  data-press
                  href={role.href}
                  className={`${card} flex min-h-20 min-w-0 flex-col items-center justify-center p-2 text-center`}
                >
                  <RoleCharacter role={role.character} className="press-icon mb-1 h-14 w-14" />
                  <span className="text-sm font-bold">{t(role.title)}</span>
                  <span className="text-xs text-[var(--text-muted)]">{t(role.hint)}</span>
                </SoundLink>
              ))}
            </div>
          </nav>
        )}

        {!signedIn && (
          <div className="space-y-1 text-center">
            <SoundLink href="/login?signup=1" data-press className={`${small} w-full`}>
              {t('📧 Daftar pakai email untuk menyimpan progres')}
            </SoundLink>
            <p className="text-xs text-[var(--text-muted)]">
              {t('Di bawah 18 tahun? Minta izin orang tua atau guru dulu.')}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            data-tour="modes"
            data-press
            aria-expanded={showModes}
            aria-controls="all-modes"
            onClick={() => {
              play('click')
              setShowModes((open) => !open)
            }}
            className={`${small} w-full`}
          >
            {t('Lihat semua mode')} <span
              aria-hidden="true"
              className={`ml-1.5 inline-block transition-transform duration-300 ${showModes ? 'rotate-180' : ''}`}
            >
              ▾
            </span>
          </button>
          <div id="all-modes" hidden={!showModes} className="rise-in space-y-2">
            <SoundLink href="/region" data-press className={`${card} block min-h-14 px-4 py-3`}>
              <span className="block text-sm font-bold">
                <span aria-hidden="true" className="press-icon">🗺️ </span>
                {t('Mode Petualangan')}
              </span>
              <span className="block text-xs text-[var(--text-muted)]">
                {t('Pilih wilayah dan misi')}
              </span>
            </SoundLink>
            <div className={`${card} px-4 py-3 opacity-60`}>
              <span className="block text-sm font-bold">
                <span aria-hidden="true">🏕️ </span>
                {t('Jelajah Bebas Klasik')}
              </span>
              <span className="block text-xs">{t('🔒 Segera Hadir')}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <SoundLink href="/settings" data-press className={small}>
            {t('⚙️ Pengaturan')}
          </SoundLink>
          <SoundLink href="/feedback" data-press className={small}>
            {t('💬 Beri Masukan')}
          </SoundLink>
          <button
            type="button"
            data-press
            onClick={() => {
              play('click')
              startTour()
            }}
            className={small}
          >
            {t('❓ Tutorial')}
          </button>
        </div>
      </div>
    </main>
  )
}
