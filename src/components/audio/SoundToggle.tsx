'use client'

import { usePathname } from 'next/navigation'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'

interface Props {
  /** Position the toggle at the top-right of the viewport. */
  floating?: boolean
  className?: string
}

export default function SoundToggle({ floating = true, className = '' }: Props) {
  const { muted, toggleMuted } = useSound()
  const { t } = useI18n()
  const pathname = usePathname()

  // Gameplay has its own toggle in the top bar so it never covers the map.
  if (floating && pathname.startsWith('/play/')) return null

  const label = muted ? t('Aktifkan suara & musik') : t('Matikan suara & musik')

  return (
    <button
      type="button"
      onClick={toggleMuted}
      aria-label={label}
      title={label}
      aria-pressed={!muted}
      className={[
        'flex items-center justify-center rounded-full border transition-all',
        'border-[var(--border-card)] bg-[var(--bg-card)]/80 text-sm text-foreground',
        'hover:border-[var(--accent-green)] hover:bg-[var(--bg-card-hover)] active:scale-95',
        'backdrop-blur-sm',
        floating
          ? 'fixed top-[calc(0.75rem+var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] right-[calc(0.75rem+var(--safe-area-inset-right,env(safe-area-inset-right,0px)))] z-40 h-11 w-11 shadow-lg'
          : 'h-7 w-7 text-xs',
        className,
      ].join(' ')}
    >
      <span aria-hidden>{muted ? '🔇' : '🔊'}</span>
    </button>
  )
}
