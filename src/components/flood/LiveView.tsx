'use client'

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { ALERT_CONTENT, alertEvents, alertRank, levelOf } from '@/lib/flood/alerts'
import { LiveSensorSource } from '@/lib/flood/live/live-source'
import { LIVE_POST_LABELS } from '@/lib/flood/live/payload'
import type { AlertLevel, LiveFeedStatus } from '@/lib/flood/types'
import AlertLog from './AlertLog'
import LedBoard from './LedBoard'
import StationTable from './StationTable'
import { useAlertSignals } from './use-alert-signals'
import { LEVEL_COLOR, LEVEL_SYMBOL, formatWib } from './flood-ui'

const IDLE: LiveFeedStatus = { state: 'idle', updatedAt: null }

/**
 * Official readings only. The demo diagram, trend chart and forecast are left
 * out on purpose: they use demo thresholds and a demo lag, which do not fit
 * real posts. Nothing here is ever shown as "normal" when data is missing.
 */
export default function LiveView() {
  const { t } = useI18n()
  const [source] = useState(() => new LiveSensorSource())
  const [vibrationOn] = useState(true)

  const snapshot = useSyncExternalStore(
    useCallback((onChange: () => void) => source.subscribe(onChange), [source]),
    () => source.getSnapshot(),
    () => null
  )
  const status = useSyncExternalStore(
    useCallback((onChange: () => void) => source.subscribeStatus(onChange), [source]),
    () => source.getStatus(),
    () => IDLE
  )

  useEffect(() => {
    source.start()
    return () => source.stop()
  }, [source])

  const current = status.state === 'ok' && snapshot !== null
  const downstream = snapshot?.readings.downstream
  const level: AlertLevel =
    current && downstream && downstream.quality !== 'missing' ? levelOf(downstream) : 'normal'
  const known = current && downstream?.quality !== 'missing'

  useAlertSignals(known ? level : 'normal', vibrationOn)

  const events = useMemo(() => (snapshot ? alertEvents(snapshot.history, 8, true) : []), [snapshot])

  const color = LEVEL_COLOR[level]
  const content = ALERT_CONTENT[level]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge badge-teal">{t('DATA RESMI')}</span>
        <p className="text-xs text-[var(--text-muted)]">
          {status.updatedAt !== null
            ? t('Sumber: Dinas SDA Prov. DKI Jakarta lewat BPBD DKI. Diperbarui {time} WIB.', {
                time: formatWib(status.updatedAt),
              })
            : t('Sumber: Dinas SDA Prov. DKI Jakarta lewat BPBD DKI.')}
        </p>
      </div>

      {known ? (
        <section
          role={alertRank(level) >= 2 ? 'alert' : 'status'}
          aria-live={alertRank(level) >= 2 ? 'assertive' : 'polite'}
          aria-label={t('Peringatan untuk sekolah dan komunitas hilir')}
          data-testid="flood-alert"
          className="eco-card p-5"
          style={{ borderColor: color, boxShadow: `0 0 0 1px ${color} inset` }}
        >
          <div key={level} className="level-in flex flex-wrap items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-extrabold"
              style={{ background: color, color: '#0d1f1a' }}
            >
              {LEVEL_SYMBOL[level]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                {t('Status resmi Pintu Air Manggarai')}
              </p>
              <p className="text-2xl font-extrabold" style={{ color }}>
                {t(content.title)}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm text-foreground">{t(content.message)}</p>
        </section>
      ) : (
        <section
          role="status"
          aria-live="polite"
          data-testid="flood-alert"
          className="eco-card p-5"
          style={{ borderColor: 'var(--accent-amber)' }}
        >
          <p className="text-lg font-extrabold text-foreground">
            {status.state === 'loading' || status.state === 'idle'
              ? t('Memuat data resmi…')
              : status.state === 'unconfigured'
                ? t('Sumber data resmi belum dihubungkan')
                : status.state === 'stale'
                  ? t('Data resmi belum diperbarui')
                  : t('Data resmi tidak dapat diambil')}
          </p>
          <p className="mt-2 text-sm text-foreground">
            {status.state === 'unconfigured'
              ? t('Mode ini butuh API atau izin dari Dinas SDA DKI Jakarta. Sementara itu gunakan mode Simulasi.')
              : t('Jangan anggap sungai aman karena data tidak tampil. Pantau bpbd.jakarta.go.id/waterlevel atau hubungi 112.')}
          </p>
        </section>
      )}

      <p className="text-[11px] text-[var(--text-muted)]">
        {t('VRASS meneruskan peringatan resmi dan tidak menerbitkan peringatan resmi.')}
      </p>

      {snapshot && (
        <>
          <StationTable
            snapshot={snapshot}
            labels={LIVE_POST_LABELS}
            clock={status.updatedAt !== null ? `${formatWib(status.updatedAt)} WIB` : undefined}
            stale={!current}
          />
          {known && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <LedBoard level={level} />
              <AlertLog
                events={events}
                labels={LIVE_POST_LABELS}
                formatTime={(timestamp) => `${formatWib(timestamp)} WIB`}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
