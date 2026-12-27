'use client'

import RoleCharacter from '@/components/ui/RoleCharacter'
import SoundLink from '@/components/audio/SoundLink'
import { useI18n } from '@/components/settings/PreferencesProvider'

const ROLES = [
  { id: 'student', href: '/student-login', title: 'Saya siswa', hint: 'Kode kelas dan PIN' },
  { id: 'teacher', href: '/login', title: 'Saya guru', hint: 'atau punya akun email' },
] as const

/** Shown on both sign-in pages, so nobody has to guess which form is theirs. */
export default function RoleChooser({ current }: { current: 'student' | 'teacher' }) {
  const { t } = useI18n()

  return (
    <nav aria-label={t('Pilih cara masuk')} className="mb-4 grid grid-cols-2 gap-2">
      {ROLES.map((role) => (
        <SoundLink
          key={role.id}
          href={role.href}
          aria-current={role.id === current ? 'page' : undefined}
          className={`flex flex-col items-center rounded-xl border-2 p-3 text-center ${
            role.id === current
              ? 'border-[var(--accent-teal)] bg-[var(--surface-selected)]'
              : 'border-[var(--border-card)] bg-[var(--surface-muted)]'
          }`}
        >
          <RoleCharacter role={role.id} className="mb-1 h-14 w-14" />
          <span className="text-sm font-bold text-foreground">{t(role.title)}</span>
          <span className="text-xs text-[var(--text-muted)]">{t(role.hint)}</span>
        </SoundLink>
      ))}
    </nav>
  )
}
