'use client'

import { useI18n } from '@/components/settings/PreferencesProvider'
import { ALERT_CONTENT, type AlertEvent } from '@/lib/flood/alerts'
import { NODE_CONFIG } from '@/lib/flood/config'
import type { SensorNodeId } from '@/lib/flood/types'
import { LEVEL_COLOR, LEVEL_SYMBOL, formatSimClock, formatWib } from './flood-ui'

export default function AlertLog({
  events,
  labels = NODE_CONFIG,
  realTime = false,
}: {
  events: AlertEvent[]
  /** Timestamps are real (shown in WIB), not the simulated clock. */
  realTime?: boolean
  labels?: Record<SensorNodeId, { label: string }>
}) {
  const { t } = useI18n()

  return (
    <section className="eco-card p-4" aria-label={t('Riwayat peringatan')}>
      <h2 className="mb-2 text-sm font-bold text-foreground">{t('Riwayat peringatan')}</h2>
      {events.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          {t('Belum ada perubahan status. Semua pos masih Normal.')}
        </p>
      ) : (
        <ol className="space-y-1.5 text-xs">
          {events.map((event) => (
            <li
              key={`${event.nodeId}-${event.timestamp}`}
              className="flex flex-wrap items-baseline gap-x-2 border-t border-[var(--border-card)] pt-1.5 first:border-t-0 first:pt-0"
            >
              <span className="text-[var(--text-muted)]">{realTime ? `${formatWib(event.timestamp)} WIB` : formatSimClock(event.timestamp)}</span>
              <span className="font-semibold text-foreground">
                {t(labels[event.nodeId].label)}
              </span>
              <span style={{ color: LEVEL_COLOR[event.to] }} className="font-semibold">
                {t(ALERT_CONTENT[event.from].title)} → {LEVEL_SYMBOL[event.to]}{' '}
                {t(ALERT_CONTENT[event.to].title)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
