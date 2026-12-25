'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import {
  ALERT_CONTENT,
  alertEvents,
  alertRank,
  communityAlert,
  levelOf,
} from '@/lib/flood/alerts'
import { forecastFromSnapshot } from '@/lib/flood/forecast'
import { SimulatedSensorSource } from '@/lib/flood/simulated-source'
import {
  SCENARIO_COPY,
  SCENARIO_ORDER,
} from '@/lib/flood/simulator'
import type {
  AlertLevel,
  FloodSnapshot,
  Forecast,
  ScenarioId,
  SimulationSpeed,
  Trend,
} from '@/lib/flood/types'
import AlertLog from './AlertLog'
import LedBoard from './LedBoard'
import RiverDiagram from './RiverDiagram'
import StationTable from './StationTable'
import { useAlertSignals } from './use-alert-signals'
import { useFloodTour } from './use-flood-tour'
import TrendChart from './TrendChart'
import {
  LEVEL_COLOR,
  LEVEL_SYMBOL,
  formatDuration,
  simClockLabel,
  useClientStartMs,
} from './flood-ui'

const SPEEDS: SimulationSpeed[] = [1, 2, 4]

function levelLabel(level: AlertLevel): string {
  return ALERT_CONTENT[level].title
}

function trendLabel(trend: Trend): string {
  if (trend === 'rising') return 'Naik'
  if (trend === 'falling') return 'Turun'
  return 'Stabil'
}

export default function SimulationView() {
  const { t } = useI18n()
  const { play } = useSound()
  const [source] = useState(() => new SimulatedSensorSource('upstream-rain'))
  const [vibrationOn, setVibrationOn] = useState(true)
  const clockStartMs = useClientStartMs()

  const snapshot = useSyncExternalStore(
    useCallback((onChange: () => void) => source.subscribe(onChange), [source]),
    () => source.getSnapshot(),
    () => source.getSnapshot()
  )
  const control = useSyncExternalStore(
    useCallback(
      (onChange: () => void) => source.subscribeControls(onChange),
      [source]
    ),
    () => source.getControlState(),
    () => source.getControlState()
  )

  useEffect(() => () => source.stop(), [source])

  const forecast = useMemo(
    () => (snapshot ? forecastFromSnapshot(snapshot) : null),
    [snapshot]
  )
  const alert = useMemo(
    () => (snapshot && forecast ? communityAlert(snapshot, forecast) : null),
    [snapshot, forecast]
  )
  const level: AlertLevel = alert?.level ?? 'normal'
  const events = useMemo(
    () => (snapshot ? alertEvents(snapshot.history) : []),
    [snapshot]
  )

  useAlertSignals(level, vibrationOn)
  const replayTour = useFloodTour()

  const handleStart = () => {
    play('start')
    source.start()
  }
  const handlePause = () => {
    play('click')
    source.stop()
  }
  const handleReset = () => {
    play('click')
    source.reset()
  }
  const handleScenario = (id: ScenarioId) => {
    play('click')
    source.setScenario(id)
  }
  const handleSpeed = (speed: SimulationSpeed) => {
    play('click')
    source.setSpeed(speed)
  }
  const testVibration = () => {
    play('toggle')
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ALERT_CONTENT.siaga.vibration)
    }
  }

  if (!snapshot || !forecast || !alert) return null

  const content = ALERT_CONTENT[level]
  const color = LEVEL_COLOR[level]
  // When the forecast raises the alert, the heading says so, and states what the
  // downstream gauge shows now, so it never seems to contradict the table below.
  const isForecast = alert.reason === 'forecast'
  const currentTitle = t(levelLabel(levelOf(snapshot.readings.downstream)))
  const progressPct = Math.round((control.elapsedMin / control.durationMin) * 100)

  return (
    <div className="space-y-5">
      {/* Simulation notice */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge badge-amber">{t('DATA SIMULASI')}</span>
        <button
          type="button"
          onClick={() => {
            play('click')
            replayTour()
          }}
          className="eco-btn-secondary ml-auto min-h-11 px-4 py-2 text-sm"
        >
          {t('Ulangi panduan')}
        </button>
        <p className="text-xs text-[var(--text-muted)]">
          {t('Angka, jeda, dan ambang peringatan pada demo ini hanya contoh, bukan data sungai sebenarnya.')}
        </p>
      </div>

      {/* Alert banner */}
      <section
        role={alertRank(level) >= 2 ? 'alert' : 'status'}
        aria-live={alertRank(level) >= 2 ? 'assertive' : 'polite'}
        aria-label={t('Peringatan untuk sekolah dan komunitas hilir')}
        data-testid="flood-alert"
        data-tour="alert"
        className="eco-card p-5"
        style={{ borderColor: color, boxShadow: `0 0 0 1px ${color} inset` }}
      >
        {/* Keyed by level, so only a change of level fades in. */}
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
              {t('Peringatan untuk sekolah dan komunitas hilir')}
            </p>
            <p className="text-2xl font-extrabold" style={{ color }}>
              {isForecast
                ? t('Diperkirakan {level}', { level: t(levelLabel(level)) })
                : t(levelLabel(level))}
            </p>
          </div>
        </div>
        <p data-testid="flood-alert-basis" className="mt-2 text-sm font-semibold text-[var(--text-secondary)]">
          {!isForecast
            ? t('Berdasarkan pembacaan hilir')
            : forecast.etaMinutes
              ? t('Hilir sekarang: {level}. Perkiraan tiba dalam {duration}.', {
                  level: currentTitle,
                  duration: formatDuration(forecast.etaMinutes, t),
                })
              : t('Hilir sekarang: {level}. Perkiraan tiba sebentar lagi.', { level: currentTitle })}
        </p>
        <p className="mt-3 text-sm text-foreground">{t(content.message)}</p>
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          {t('Ini simulasi untuk pembelajaran. VRASS meneruskan peringatan resmi dan tidak menerbitkan peringatan resmi.')}
        </p>
      </section>

      {control.elapsedMin === 0 && !control.running && (
        <section
          role="status"
          data-testid="scenario-hint"
          className="eco-card flex flex-wrap items-center gap-3 p-3"
          style={{ borderColor: 'var(--accent-teal)' }}
        >
          <p className="min-w-0 flex-1 text-sm text-foreground">
            {t('Skenario "{name}" sudah dipilih tetapi belum berjalan. Hujan dan kenaikan air baru muncul setelah simulasi dimulai.', {
              name: t(SCENARIO_COPY[control.scenarioId].title),
            })}
          </p>
          <button type="button" onClick={handleStart} className="eco-btn-primary px-4 py-2 text-sm">
            {t('▶ Mulai skenario ini')}
          </button>
        </section>
      )}

      <RiverDiagram snapshot={snapshot} />

      <div data-tour="posts">
        <StationTable
          snapshot={snapshot}
          clock={simClockLabel(snapshot.timestamp, clockStartMs)}
          simulated
        />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <ForecastPanel forecast={forecast} snapshot={snapshot} />

        {/* Controls */}
        <section className="eco-card p-4" aria-label={t('Kontrol simulasi')} data-tour="controls">
          <h2 className="mb-3 text-sm font-bold text-foreground">
            {t('Kontrol simulasi')}
          </h2>

          <p className="mb-1.5 text-[11px] text-[var(--text-muted)]">
            {t('Skenario')}
          </p>
          <div className="mb-3 grid gap-2" role="group" aria-label={t('Skenario')}>
            {SCENARIO_ORDER.map((id) => {
              const active = control.scenarioId === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleScenario(id)}
                  className="rounded-xl border p-2.5 text-left transition-colors"
                  style={{
                    borderColor: active ? 'var(--accent-teal)' : 'var(--border-card)',
                    background: active ? 'var(--surface-selected)' : 'var(--surface-muted)',
                  }}
                >
                  <span className="block text-sm font-semibold text-foreground">
                    {t(SCENARIO_COPY[id].title)}
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    {t(SCENARIO_COPY[id].description)}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            {control.running ? (
              <button type="button" onClick={handlePause} className="eco-btn-secondary px-4 py-2 text-sm">
                {t('⏸ Jeda')}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                disabled={control.finished}
                className="eco-btn-primary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {control.elapsedMin > 0 ? t('▶ Lanjut') : t('▶ Mulai')}
              </button>
            )}
            <button type="button" onClick={handleReset} className="eco-btn-secondary px-4 py-2 text-sm">
              {t('↺ Ulang')}
            </button>

            <div className="ml-auto flex items-center gap-1" role="group" aria-label={t('Kecepatan')}>
              {SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  aria-pressed={control.speed === speed}
                  onClick={() => handleSpeed(speed)}
                  className={`badge cursor-pointer ${
                    control.speed === speed ? 'badge-teal' : 'badge-gray'
                  }`}
                >
                  {speed}×
                </button>
              ))}
            </div>
          </div>

          <div
            className="mb-1 h-2 overflow-hidden rounded-full"
            style={{ background: 'var(--track-bg)' }}
            role="progressbar"
            aria-label={t('Kemajuan skenario')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${progressPct}%`, background: 'var(--accent-teal)' }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {control.finished
              ? t('Skenario selesai. Pilih Ulang atau skenario lain.')
              : t('Waktu simulasi: {elapsed} dari {total}', {
                  elapsed: formatDuration(control.elapsedMin, t),
                  total: formatDuration(control.durationMin, t),
                })}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-card)] pt-3">
            <button
              type="button"
              role="switch"
              aria-checked={vibrationOn}
              onClick={() => setVibrationOn((on) => !on)}
              className={`badge cursor-pointer ${vibrationOn ? 'badge-teal' : 'badge-gray'}`}
            >
              {vibrationOn ? t('📳 Getaran aktif') : t('📳 Getaran nonaktif')}
            </button>
            <button type="button" onClick={testVibration} className="badge badge-gray cursor-pointer">
              {t('Uji getaran')}
            </button>
            <span className="text-[11px] text-[var(--text-muted)]">
              {t('Suara mengikuti pengaturan volume.')}
            </span>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <LedBoard level={level} forecast={isForecast} />
        <AlertLog
          events={events}
          formatTime={(timestamp) => simClockLabel(timestamp, clockStartMs)}
        />
      </div>

      <TrendChart history={snapshot.history} durationMin={control.durationMin} />

    </div>
  )
}

function ForecastPanel({
  forecast,
  snapshot,
}: {
  forecast: Forecast
  snapshot: FloodSnapshot
}) {
  const { t } = useI18n()
  const upstream = snapshot.readings.upstream

  return (
    <section className="eco-card p-4" aria-label={t('Prakiraan simpul hilir')}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">
          {t('Prakiraan simpul hilir')}
        </h2>
        <span className="badge badge-gray">{t('Model demo')}</span>
      </div>

      {forecast.status === 'none' && (
        <p className="text-sm text-[var(--text-secondary)]">
          {t('Belum ada kenaikan berarti di hulu. Tidak ada kiriman air yang perlu diwaspadai.')}
        </p>
      )}

      {forecast.status === 'incoming' && (
        <div className="space-y-2">
          <p className="text-sm text-foreground">
            {t('Kenaikan dari hulu diperkirakan tiba di hilir dalam')}{' '}
            <strong>
              {formatDuration(forecast.etaMinutes ?? 0, t)}
            </strong>
            .
          </p>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <dt className="text-[var(--text-muted)]">{t('Puncak di hilir (perkiraan)')}</dt>
            <dd className="text-right font-semibold text-foreground">
              {forecast.predictedDownstreamPeakCm} cm
            </dd>
            <dt className="text-[var(--text-muted)]">{t('Level yang diperkirakan')}</dt>
            <dd
              className="text-right font-semibold"
              style={{ color: LEVEL_COLOR[forecast.predictedLevel] }}
            >
              {LEVEL_SYMBOL[forecast.predictedLevel]} {t(levelLabel(forecast.predictedLevel))}
            </dd>
            <dt className="text-[var(--text-muted)]">{t('Tren di hulu')}</dt>
            <dd className="text-right text-foreground">
              {t(trendLabel(forecast.upstreamTrend))} ({forecast.upstreamRatePerHourCm} cm/{t('jam')})
            </dd>
            <dt className="text-[var(--text-muted)]">{t('Tinggi di hulu')}</dt>
            <dd className="text-right text-foreground">{upstream.waterLevelCm} cm</dd>
          </dl>
        </div>
      )}

      {forecast.status === 'arrived' && (
        <p className="text-sm text-foreground">
          {t('Kenaikan dari hulu sudah tiba di hilir. Ikuti pembacaan simpul hilir.')}
        </p>
      )}

      <p className="mt-3 text-[11px] text-[var(--text-muted)]">
        {t('Prakiraan memakai model jeda sederhana. Model terlatih menyusul setelah ada data sensor nyata.')}
      </p>
    </section>
  )
}
