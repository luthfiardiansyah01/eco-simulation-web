'use client'

import { useI18n } from '@/components/settings/PreferencesProvider'
import {
  DIAGRAM_MAX_LEVEL_CM,
  NODE_CONFIG,
  SIM_EPOCH_MS,
} from '@/lib/flood/config'
import type { SensorHistory, SensorNodeId } from '@/lib/flood/types'
import { SENSOR_NODE_IDS } from '@/lib/flood/types'
import { LEVEL_COLOR } from './flood-ui'

const W = 720
const H = 240
const PAD = { left: 44, right: 60, top: 14, bottom: 34 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom

/** Different colour and dash per node, so lines are told apart without colour. */
const LINE_STYLE: Record<
  SensorNodeId,
  { stroke: string; dash?: string; width: number }
> = {
  upstream: { stroke: '#2dd4bf', width: 2 },
  midstream: { stroke: '#a78bfa', dash: '6 4', width: 2 },
  downstream: { stroke: '#fbbf24', dash: '2 3', width: 3 },
}

export default function TrendChart({
  history,
  durationMin,
}: {
  history: SensorHistory
  durationMin: number
}) {
  const { t } = useI18n()

  const x = (timestamp: number) =>
    PAD.left +
    (Math.max(0, Math.min(durationMin, (timestamp - SIM_EPOCH_MS) / 60_000)) /
      durationMin) *
      PLOT_W
  const y = (levelCm: number) =>
    PAD.top +
    PLOT_H -
    (Math.max(0, Math.min(DIAGRAM_MAX_LEVEL_CM, levelCm)) /
      DIAGRAM_MAX_LEVEL_CM) *
      PLOT_H

  const hourTicks: number[] = []
  for (let minute = 0; minute <= durationMin; minute += 240) hourTicks.push(minute)
  const levelTicks = [0, 100, 200, 300, 400]
  const downstream = NODE_CONFIG.downstream.thresholds

  return (
    <div className="eco-card p-4">
      <h2 className="mb-1 text-sm font-bold text-foreground">
        {t('Tren tinggi muka air')}
      </h2>
      <p className="mb-2 text-[11px] text-[var(--text-muted)]">
        {t('Garis putus-putus berwarna menandai ambang peringatan simpul hilir.')}
      </p>

      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="group"
        aria-label={t('Grafik tren, geser ke samping untuk melihat seluruhnya')}
      >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t('Grafik tinggi muka air tiga simpul sepanjang skenario')}
        className="h-auto w-full min-w-[640px]"
      >
        {levelTicks.map((value) => (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(value)}
              y2={y(value)}
              stroke="var(--border-card)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 6}
              y={y(value) + 4}
              textAnchor="end"
              fontSize="12"
              fill="var(--text-muted)"
            >
              {value}
            </text>
          </g>
        ))}
        <text x={4} y={PAD.top + 8} fontSize="12" fill="var(--text-muted)">
          cm
        </text>

        {hourTicks.map((minute) => {
          const px = PAD.left + (minute / durationMin) * PLOT_W
          return (
            <text
              key={minute}
              x={px}
              y={H - 12}
              textAnchor="middle"
              fontSize="12"
              fill="var(--text-muted)"
            >
              {`${minute / 60} ${t('jam')}`}
            </text>
          )
        })}

        {(
          [
            ['waspada', downstream.waspada],
            ['siaga', downstream.siaga],
            ['awas', downstream.awas],
          ] as const
        ).map(([name, value]) => (
          <g key={name}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(value)}
              y2={y(value)}
              stroke={LEVEL_COLOR[name]}
              strokeWidth="1"
              strokeDasharray="5 4"
              opacity="0.8"
            />
            <text
              x={W - PAD.right + 4}
              y={y(value) + 3}
              fontSize="12"
              fill={LEVEL_COLOR[name]}
            >
              {name === 'waspada'
                ? t('Waspada')
                : name === 'siaga'
                  ? t('Siaga')
                  : t('Awas')}
            </text>
          </g>
        ))}

        {SENSOR_NODE_IDS.map((id) => {
          const readings = history[id]
          if (readings.length < 2) return null
          const style = LINE_STYLE[id]
          const points = readings
            .map((r) => `${x(r.timestamp).toFixed(1)},${y(r.waterLevelCm).toFixed(1)}`)
            .join(' ')
          const latest = readings[readings.length - 1]
          return (
            <g key={id}>
            <polyline
              points={points}
              fill="none"
              stroke={style.stroke}
              strokeWidth={style.width}
              strokeDasharray={style.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle
              className="gauge-point"
              data-testid={`latest-${id}`}
              cx={x(latest.timestamp)}
              cy={y(latest.waterLevelCm)}
              style={{ cx: x(latest.timestamp), cy: y(latest.waterLevelCm) }}
              r="4"
              fill={style.stroke}
            />
            </g>
          )
        })}
      </svg>
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
        {SENSOR_NODE_IDS.map((id) => {
          const style = LINE_STYLE[id]
          return (
            <li key={id} className="inline-flex items-center gap-1.5">
              <svg width="26" height="8" aria-hidden="true">
                <line
                  x1="0"
                  x2="26"
                  y1="4"
                  y2="4"
                  stroke={style.stroke}
                  strokeWidth={style.width}
                  strokeDasharray={style.dash}
                />
              </svg>
              {t(NODE_CONFIG[id].label)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
