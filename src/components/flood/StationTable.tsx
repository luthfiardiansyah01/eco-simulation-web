'use client'

import { useI18n } from '@/components/settings/PreferencesProvider'
import { ALERT_CONTENT, isRaining, levelForReading } from '@/lib/flood/alerts'
import { NODE_CONFIG } from '@/lib/flood/config'
import type { FloodSnapshot } from '@/lib/flood/types'
import { SENSOR_NODE_IDS } from '@/lib/flood/types'
import { LEVEL_COLOR, LEVEL_SYMBOL, formatSimClock } from './flood-ui'

/**
 * Observation posts in one table: water level, rain and status per post,
 * the way a basin flood-warning dashboard lists them.
 */
export default function StationTable({ snapshot }: { snapshot: FloodSnapshot }) {
  const { t } = useI18n()

  return (
    <section className="eco-card p-4" aria-label={t('Pos pengamatan')}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">{t('Pos pengamatan')}</h2>
        <span className="text-[11px] text-[var(--text-muted)]">
          {t('Diperbarui: {time} (waktu simulasi)', {
            time: formatSimClock(snapshot.timestamp),
          })}
        </span>
      </div>

      <div>
        <table className="w-full text-left text-[11px] sm:text-xs">
          <caption className="sr-only">{t('Pos pengamatan')}</caption>
          <thead>
            <tr className="text-[var(--text-muted)]">
              <th scope="col" className="py-1.5 pr-1.5 font-semibold">{t('Pos')}</th>
              <th scope="col" className="py-1.5 pr-1.5 font-semibold">{t('Tinggi')}</th>
              <th scope="col" className="py-1.5 pr-1.5 font-semibold">{t('Hujan')}</th>
              <th scope="col" className="py-1.5 font-semibold">{t('Status')}</th>
            </tr>
          </thead>
          <tbody>
            {SENSOR_NODE_IDS.map((id) => {
              const reading = snapshot.readings[id]
              const level = levelForReading(id, reading.waterLevelCm)
              const raining = isRaining(reading.rainfallMmH)
              return (
                <tr key={id} className="border-t border-[var(--border-card)]">
                  <th scope="row" className="py-2 pr-1.5 font-semibold text-foreground">
                    {t(NODE_CONFIG[id].label)}
                    <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                      {t(NODE_CONFIG[id].place)}
                    </span>
                  </th>
                  <td className="py-2 pr-1.5 text-foreground">{reading.waterLevelCm} cm</td>
                  <td className="py-2 pr-1.5 text-foreground">
                    {raining ? t('Hujan') : t('Tidak hujan')}
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      {reading.rainfallMmH} mm/{t('jam')}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className="font-semibold" style={{ color: LEVEL_COLOR[level] }}>
                      {LEVEL_SYMBOL[level]} {t(ALERT_CONTENT[level].title)}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
