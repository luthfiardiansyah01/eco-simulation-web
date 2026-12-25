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

/**
 * The phone drawing is narrow enough to show all three posts at once. It has no
 * room for a label on every threshold line, so a legend explains the colours.
 */
const LAYOUTS = {
  wide: {
    width: 720,
    nodeX: { upstream: 120, midstream: 360, downstream: 600 },
    river: [20, 700],
    arrows: [240, 480],
    thresholdLabels: true,
  },
  compact: {
    width: 340,
    nodeX: { upstream: 57, midstream: 170, downstream: 283 },
    river: [8, 332],
    arrows: [113.5, 226.5],
    thresholdLabels: false,
  },
} as const

const THRESHOLD_NAMES = { waspada: 'Waspada', siaga: 'Siaga', awas: 'Awas' } as const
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

      {(['compact', 'wide'] as const).map((size) => {
        const layout = LAYOUTS[size]
        const [riverStart, riverEnd] = layout.river
        const wave = (riverEnd - riverStart) / 6
        return (
      <svg
        key={size}
        data-testid={`river-diagram-${size}`}
        viewBox={`0 0 ${layout.width} 320`}
        role="img"
        aria-label={`${t('Diagram tinggi muka air tiga simpul sungai')}. ${summary}`}
        className={`h-auto w-full ${size === 'compact' ? 'sm:hidden' : 'hidden sm:block'}`}
      >
        {/* River band and flow arrows */}
        <path
          d={`M${riverStart} ${GAUGE_BOTTOM + 14} q ${wave / 2} -10 ${wave} 0 ${`t ${wave} 0 `.repeat(5)}`}
          fill="none"
          stroke="var(--accent-teal)"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.55"
        />
        {layout.arrows.map((x) => (
          <path
            key={x}
            d={`M${x - 10} ${GAUGE_BOTTOM + 8} L${x + 6} ${GAUGE_BOTTOM + 14} L${x - 10} ${GAUGE_BOTTOM + 20} Z`}
            fill="var(--accent-teal)"
          />
        ))}
        <text
          x={layout.arrows[0]}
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
          x={layout.arrows[1]}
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
          const x = layout.nodeX[id]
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
                // As CSS too, so the change between readings can be animated.
                className="gauge-water"
                style={{ y: fillTop, height: Math.max(0, GAUGE_BOTTOM - fillTop - 2) }}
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
                  {layout.thresholdLabels && (
                    <text
                      x={x + GAUGE_WIDTH / 2 + 10}
                      y={levelToY(value) + 4}
                      fontSize="12"
                      fill={LEVEL_COLOR[name]}
                    >
                      {t(THRESHOLD_NAMES[name])}
                    </text>
                  )}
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
        )
      })}

      <ul className="mt-2 flex justify-center gap-3 text-[11px] sm:hidden">
        {(['waspada', 'siaga', 'awas'] as const).map((name) => (
          <li key={name} className="flex items-center gap-1" style={{ color: LEVEL_COLOR[name] }}>
            <span aria-hidden="true">- -</span>
            {t(THRESHOLD_NAMES[name])}
          </li>
        ))}
      </ul>
    </div>
  )
}
