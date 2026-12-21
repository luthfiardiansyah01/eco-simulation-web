'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { RainFeed, type RainFeedSnapshot } from '@/lib/flood/rain/rain-feed'
import { RAIN_LOCATIONS, RAIN_LOOKAHEAD_HOURS } from '@/lib/flood/rain/weather'
import { SENSOR_NODE_IDS } from '@/lib/flood/types'
import { formatWib } from './flood-ui'

const IDLE: RainFeedSnapshot = { state: 'idle', data: null }

/**
 * Rainfall around the three posts from a weather service. It is shown beside
 * the official readings, never mixed into them, and it is not an alert.
 */
export default function RainPanel() {
  const { t } = useI18n()
  const [feed] = useState(() => new RainFeed())

  const snapshot = useSyncExternalStore(
    useCallback((onChange: () => void) => feed.subscribe(onChange), [feed]),
    () => feed.getSnapshot(),
    () => IDLE
  )

  useEffect(() => {
    feed.start()
    return () => feed.stop()
  }, [feed])

  const { state, data } = snapshot

  return (
    <section className="eco-card p-4" aria-label={t('Curah hujan sekitar pos')}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">{t('Curah hujan sekitar pos')}</h2>
        <span className="badge badge-gray">WeatherAPI.com</span>
      </div>

      {state === 'unconfigured' && (
        <p className="text-xs text-[var(--text-muted)]">
          {t('Data hujan belum dihubungkan. Server butuh kunci WeatherAPI.')}
        </p>
      )}
      {(state === 'idle' || state === 'loading') && (
        <p className="text-xs text-[var(--text-muted)]">{t('Memuat data hujan…')}</p>
      )}
      {state === 'error' && !data && (
        <p className="text-xs text-[var(--text-muted)]">{t('Data hujan tidak dapat diambil.')}</p>
      )}

      {data && (
        <>
          <table className="w-full text-left text-[11px] sm:text-xs">
            <caption className="sr-only">{t('Curah hujan sekitar pos')}</caption>
            <thead>
              <tr className="text-[var(--text-muted)]">
                <th scope="col" className="py-1.5 pr-1.5 font-semibold">{t('Lokasi')}</th>
                <th scope="col" className="py-1.5 pr-1.5 font-semibold">{t('Sekarang')}</th>
                <th scope="col" className="py-1.5 font-semibold">
                  {t('{hours} jam ke depan', { hours: RAIN_LOOKAHEAD_HOURS })}
                </th>
              </tr>
            </thead>
            <tbody>
              {SENSOR_NODE_IDS.map((id) => {
                const report = data.locations[id]
                return (
                  <tr key={id} className="border-t border-[var(--border-card)]">
                    <th scope="row" className="py-2 pr-1.5 font-semibold text-foreground">
                      {t(RAIN_LOCATIONS[id].label)}
                    </th>
                    {report ? (
                      <>
                        <td className="py-2 pr-1.5 text-foreground">
                          {report.currentMm} mm
                          {report.condition && (
                            <span className="block text-[10px] text-[var(--text-muted)]">
                              {report.condition}
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-foreground">
                          {t('hingga {mm} mm/jam', { mm: report.nextMaxMm })}
                          <span className="block text-[10px] text-[var(--text-muted)]">
                            {t('peluang hujan {chance}%', { chance: report.nextMaxChance })}
                          </span>
                        </td>
                      </>
                    ) : (
                      <td colSpan={2} className="py-2 text-[var(--text-muted)]">
                        {t('Tidak tersedia')}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-[var(--text-muted)]">
            {state === 'error'
              ? t('Pembaruan terakhir gagal. Data di atas dari {time} WIB.', { time: formatWib(data.fetchedAt) })
              : t('Diperbarui {time} WIB.', { time: formatWib(data.fetchedAt) })}{' '}
            {t('Ini perkiraan layanan cuaca untuk titik sekitar pos, bukan alat ukur hujan resmi, dan bukan peringatan banjir.')}{' '}
            <a
              href="https://www.weatherapi.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {t('Data cuaca oleh WeatherAPI.com')}
            </a>
          </p>
        </>
      )}
    </section>
  )
}
