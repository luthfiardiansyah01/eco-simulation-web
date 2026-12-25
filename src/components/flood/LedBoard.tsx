'use client'

import { useI18n } from '@/components/settings/PreferencesProvider'
import { ALERT_CONTENT } from '@/lib/flood/alerts'
import type { AlertLevel } from '@/lib/flood/types'
import { LEVEL_COLOR, LEVEL_SYMBOL } from './flood-ui'

/**
 * A simulated roadside warning board: the short message a display near the
 * river would show. It repeats the community alert in a form that is readable
 * from a distance, and it does not replace the full alert above it.
 */
export default function LedBoard({
  level,
  forecast = false,
}: {
  level: AlertLevel
  /** The level is expected, not yet measured. */
  forecast?: boolean
}) {
  const { t } = useI18n()
  const color = LEVEL_COLOR[level]
  const title = t(ALERT_CONTENT[level].title).toUpperCase()

  return (
    <section className="eco-card p-4" aria-label={t('Papan peringatan (simulasi)')}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">
          {t('Papan peringatan (simulasi)')}
        </h2>
        <span className="badge badge-gray">{t('Tampilan LED')}</span>
      </div>
      <div
        className="rounded-xl px-4 py-5 text-center font-mono"
        style={{ background: '#05090a', border: `2px solid ${color}` }}
      >
        <p className="text-xs tracking-[0.3em]" style={{ color }}>
          {forecast ? t('PRAKIRAAN HILIR') : t('STATUS SUNGAI HILIR')}
        </p>
        <p key={level} className="level-in mt-1 text-3xl font-extrabold tracking-widest" style={{ color }}>
          {LEVEL_SYMBOL[level]} {title}
        </p>
      </div>
    </section>
  )
}
