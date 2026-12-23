'use client'

import { useI18n } from '@/components/settings/PreferencesProvider'
import { levelForReading } from '@/lib/flood/alerts'
import {
  DIAGRAM_MAX_LEVEL_CM,
  LAG_MID_TO_DOWN_MIN,
  LAG_UP_TO_MID_MIN,
  NODE_CONFIG,
} from '@/lib/flood/config'
import type { FloodSnapshot } from '@/lib/flood/types'
import { SENSOR_NODE_IDS } from '@/lib/flood/types'
import { LEVEL_COLOR, LEVEL_SYMBOL, formatDuration } from './flood-ui'

const NODE_X = { upstream: 120, midstream: 360, downstream: 600 } as const
const GAUGE_TOP = 34
const GAUGE_HEIGHT = 160
const GAUGE_BOTTOM = GAUGE_TOP + GAUGE_HEIGHT
const GAUGE_WIDTH = 44

function levelToY(levelCm: number): number {
  const clamped = Math.max(0, Math.min(DIAGRAM_MAX_LEVEL_CM, levelCm))
  return GAUGE_BOTTOM - (clamped / DIAGRAM_MAX_LEVEL_CM) * GAUGE_HEIGHT
}

export default function RiverDiagram({ snapshot }: { snapshot: FloodSnapshot }) {
  const { t } = useI18n()

  const summary = SENSOR_NODE_IDS.map((id) => {
    const reading = snapshot.readings[id]
    const level = levelForReading(id, reading.waterLevelCm)
    return `${t(NODE_CONFIG[id].label)}: ${reading.waterLevelCm} cm, ${t(
      level === 'normal'
        ? 'Normal'
        : level === 'waspada'
          ? 'Waspada'
          : level === 'siaga'
            ? 'Siaga'
            : 'Awas'
    )}`
  }).join('; ')

  return (
    <div className="eco-card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">
          {t('Aliran sungai dari hulu ke hilir')}
        </h2>
        <span className="text-[11px] text-[var(--text-muted)]">
          {t('Hulu → Hilir')}
        </span>
      </div>

      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="group"
        aria-label={t('Diagram sungai, geser ke samping untuk melihat seluruhnya')}
      >
      <svg
        viewBox="0 0 720 320"
        role="img"
        aria-label={`${t('Diagram tinggi muka air tiga simpul sungai')}. ${summary}`}
        className="h-auto w-full min-w-[640px]"
      >
        {/* River band and flow arrows */}
        <path
          d={`M20 ${GAUGE_BOTTOM + 14} Q 80 ${GAUGE_BOTTOM + 4} 140 ${GAUGE_BOTTOM + 14} T 260 ${GAUGE_BOTTOM + 14} T 380 ${GAUGE_BOTTOM + 14} T 500 ${GAUGE_BOTTOM + 14} T 620 ${GAUGE_BOTTOM + 14} T 700 ${GAUGE_BOTTOM + 14}`}
          fill="none"
          stroke="var(--accent-teal)"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.55"
        />
        {[240, 480].map((x) => (
          <path
            key={x}
            d={`M${x - 10} ${GAUGE_BOTTOM + 8} L${x + 6} ${GAUGE_BOTTOM + 14} L${x - 10} ${GAUGE_BOTTOM + 20} Z`}
            fill="var(--accent-teal)"
          />
        ))}
        <text
          x={240}
          y={GAUGE_BOTTOM + 40}
          textAnchor="middle"
          fontSize="12"
          fill="var(--text-muted)"
        >
          {t('Jeda ±{duration}', {
            duration: formatDuration(LAG_UP_TO_MID_MIN, t),
          })}
        </text>
        <text
          x={480}
          y={GAUGE_BOTTOM + 40}
          textAnchor="middle"
          fontSize="12"
          fill="var(--text-muted)"
        >
          {t('Jeda ±{duration}', {
            duration: formatDuration(LAG_MID_TO_DOWN_MIN, t),
          })}
        </text>

        {SENSOR_NODE_IDS.map((id) => {
          const config = NODE_CONFIG[id]
          const reading = snapshot.readings[id]
          const level = levelForReading(id, reading.waterLevelCm)
          const color = LEVEL_COLOR[level]
          const x = NODE_X[id]
          const fillTop = levelToY(reading.waterLevelCm)
          const labelY = GAUGE_BOTTOM + 66

          return (
            <g key={id}>
              {/* Gauge frame */}
              <rect
                x={x - GAUGE_WIDTH / 2}
                y={GAUGE_TOP}
                width={GAUGE_WIDTH}
                height={GAUGE_HEIGHT}
                rx="6"
                fill="var(--track-bg)"
                stroke="var(--border-card)"
              />
              {/* Water level */}
              <rect
                x={x - GAUGE_WIDTH / 2 + 2}
                y={fillTop}
                width={GAUGE_WIDTH - 4}
                height={GAUGE_BOTTOM - fillTop - 2}
                rx="4"
                fill={color}
                opacity="0.9"
              />
              {/* Threshold ticks with labels */}
              {(
                [
                  ['waspada', config.thresholds.waspada],
                  ['siaga', config.thresholds.siaga],
                  ['awas', config.thresholds.awas],
                ] as const
              ).map(([name, value]) => (
                <g key={name}>
                  <line
                    x1={x - GAUGE_WIDTH / 2 - 6}
                    x2={x + GAUGE_WIDTH / 2 + 6}
                    y1={levelToY(value)}
                    y2={levelToY(value)}
                    stroke={LEVEL_COLOR[name]}
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={x + GAUGE_WIDTH / 2 + 10}
                    y={levelToY(value) + 4}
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

              {/* Value above the gauge */}
              <text
                x={x}
                y={GAUGE_TOP - 10}
                textAnchor="middle"
                fontSize="15"
                fontWeight="700"
                fill={color}
              >
                {`${LEVEL_SYMBOL[level]} ${reading.waterLevelCm} cm`}
              </text>

              {/* Labels */}
              <text
                x={x}
                y={labelY}
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="var(--foreground)"
              >
                {t(config.label)}
              </text>
              <text
                x={x}
                y={labelY + 17}
                textAnchor="middle"
                fontSize="12"
                fill="var(--text-muted)"
              >
                {t(config.place)}
              </text>
              <text
                x={x}
                y={labelY + 35}
                textAnchor="middle"
                fontSize="13"
                fill="var(--text-secondary)"
              >
                {`🌧 ${reading.rainfallMmH} mm/${t('jam')}`}
              </text>
            </g>
          )
        })}
      </svg>
      </div>
    </div>
  )
}
