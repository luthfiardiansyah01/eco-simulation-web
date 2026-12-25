'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SoundToggle from '@/components/audio/SoundToggle'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import AchievementToast from '@/components/game/AchievementToast'
import FeedbackPopup from '@/components/feedback/FeedbackPopup'
import { SAVE_MESSAGES, useRoundsSave } from '@/components/game/useRoundsSave'
import { useExitGuard } from '@/components/game/useExitGuard'
import IsometricMap, { type MapActionTrigger } from '@/components/game/IsometricMap'
import Celebration from '@/components/game/Celebration'
import RainOverlay from '@/components/game/RainOverlay'
import { useRollingNumber } from '@/components/game/use-rolling-number'
import { riverGrove } from '@/lib/gameplay/grove'
import { BackLink } from '@/components/layout/Navigation'
import type { Difficulty } from '@/lib/gameplay/difficulty'
import { motionReduced } from '@/lib/motion'
import type { RiverSurge } from '@/lib/gameplay/river-surge'
import type { MapHotspot } from '@/lib/gameplay/hotspots'
import {
  ACTION_COST,
  ROUNDS,
  SERVER_DIFFICULTY,
  WATER_TARGET,
  applyAction,
  attemptActions,
  blockedReason,
  isFinished,
  isWon,
  rain,
  rainReport,
  startState,
  waterQuality,
  type StageBAction,
  type StageBLevel,
  type StageBState,
} from '@/lib/gameplay/stage-b'
import { newAttemptId } from '@/lib/gameplay/session'
import type { RoundsAttempt } from '@/lib/supabase/progress'
import type { GameAction } from '@/types'

type Place = {
  id: string
  action: StageBAction
  name: string
  icon: string
  row: number
  col: number
  clue: string
  actionLabel: string
  doneLabel: string
  effect: GameAction
}

const PLACES: Place[] = [
  {
    id: 'bantaran',
    action: 'angkut',
    name: 'Bantaran sungai',
    icon: '🗑️',
    row: 6,
    col: 5,
    clue: 'Sampah plastik menumpuk. Kata warga, bulan lalu sudah diangkut, tetapi muncul lagi.',
    actionLabel: 'Angkut sampah',
    doneLabel: 'Sampah sudah diangkut',
    effect: 'clean_waste',
  },
  {
    id: 'permukiman',
    action: 'edukasi',
    name: 'Permukiman warga',
    icon: '🏠',
    row: 1,
    col: 5,
    clue: 'Banyak rumah membuang sampah ke sungai karena belum punya kebiasaan lain.',
    actionLabel: 'Ajak dan edukasi warga',
    doneLabel: 'Warga sudah diedukasi',
    effect: 'analyze_area',
  },
  {
    id: 'saluran',
    action: 'ipal',
    name: 'Saluran pembuangan',
    icon: '🚰',
    row: 4,
    col: 7,
    clue: 'Air sabun dan limbah dapur keluar dari pipa setiap hari, hujan atau tidak.',
    actionLabel: 'Bangun pengolah limbah',
    doneLabel: 'Pengolah limbah sudah dibangun',
    effect: 'build_filter',
  },
  {
    id: 'tebing',
    action: 'tanam',
    name: 'Tebing sungai',
    icon: '🌱',
    row: 5,
    col: 3,
    clue: 'Tanahnya gundul. Setiap hujan air berubah cokelat. Bibit pohon butuh waktu untuk berakar.',
    actionLabel: 'Tanam pohon',
    doneLabel: 'Pohon sudah ditanam',
    effect: 'plant_tree',
  },
  {
    id: 'lubuk',
    action: 'aerator',
    name: 'Lubuk ikan',
    icon: '🐟',
    row: 2,
    col: 6,
    clue: 'Ikan megap-megap di permukaan karena air kekurangan oksigen.',
    actionLabel: 'Pasang aerator',
    doneLabel: 'Aerator sedang menyala',
    effect: 'scan_water',
  },
]

/** Whether the problem at a place can be seen right now. */
function isProblem(state: StageBState, action: StageBAction): boolean {
  switch (action) {
    case 'angkut':
      return state.waste
    case 'edukasi':
      return !state.educated
    case 'ipal':
      return state.sewage
    case 'tanam':
      return state.erosion
    case 'aerator':
      return !state.aerated && waterQuality(state) < WATER_TARGET
  }
}

const ACTION_SOUNDS = {
  angkut: 'clean',
  edukasi: 'map',
  ipal: 'filter',
  tanam: 'plant',
  aerator: 'water',
} as const

const card = 'rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]/70 p-4'
const secondary =
  'block min-h-12 w-full rounded-xl border border-[var(--border-card)] px-4 py-3 text-center text-base font-bold text-foreground'
const primary =
  'min-h-12 w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-bold text-emerald-950 disabled:cursor-not-allowed disabled:opacity-40'

/** One play-through as the server receives it. */
type Play = { id: string; startedAt: number }

const newPlay = (): Play => ({ id: newAttemptId(), startedAt: Date.now() })

function toAttempt(play: Play, state: StageBState): RoundsAttempt {
  return {
    id: play.id,
    difficulty: SERVER_DIFFICULTY[state.level],
    actions: attemptActions(state),
    durationSeconds: Math.round((Date.now() - play.startedAt) / 1000),
  }
}

const LEVEL_OF: Record<Difficulty, StageBLevel> = { easy: 'mudah', normal: 'normal', hard: 'sulit' }

export default function RiverRoundsGame({
  regionId,
  level,
  title,
  difficulty,
}: {
  regionId: string
  level: number
  title: string
  difficulty: Difficulty
}) {
  const { t } = useI18n()
  const { play: playSound, startAmbience, stopAmbience } = useSound()
  const [state, setState] = useState(() => startState(LEVEL_OF[difficulty]))
  const [play, setPlay] = useState(newPlay)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [report, setReport] = useState<{ lines: string[]; before: number } | null>(null)
  const triggerRef = useRef<MapActionTrigger | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const [surge, setSurge] = useState<RiverSurge | null>(null)
  const [raining, setRaining] = useState(false)
  const shownWater = useRollingNumber(waterQuality(state))
  const shownCoins = useRollingNumber(state.coins)
  const { save, achievements, saveWin, recordLoss, reset } = useRoundsSave('submit_stage_b', () =>
    isFinished(state) || attemptActions(state).length === 0 ? null : toAttempt(play, state)
  )

  const exitHref = `/briefing/${regionId}/${level}?difficulty=${difficulty}`
  const exit = useExitGuard(
    save?.state === 'error'
      ? 'unsaved'
      : !isFinished(state) && attemptActions(state).length > 0
        ? 'unfinished'
        : null,
    exitHref
  )

  useEffect(() => {
    startAmbience()
    return () => stopAmbience()
  }, [startAmbience, stopAmbience])

  const saveGame = async (won: StageBState) => {
    const saved = await saveWin(toAttempt(play, won), {
      treesPlanted: 50,
      pollutionLevel: 100 - waterQuality(won),
    })
    if (saved) playSound('missionComplete')
  }

  const registerTrigger = useCallback((trigger: MapActionTrigger) => {
    triggerRef.current = trigger
  }, [])

  const restart = () => {
    playSound('click')
    setPlay(newPlay())
    setState(startState(LEVEL_OF[difficulty]))
    setSelectedId(null)
    setReport(null)
    setSurge(null)
    setRaining(false)
    reset()
  }

  const act = (place: Place) => {
    if (blockedReason(state, place.action)) return
    setState(applyAction(state, place.action))
    triggerRef.current?.(place.effect)
    playSound(ACTION_SOUNDS[place.action])
  }

  /** Brings the map into view, so what it shows is not missed. */
  const showMap = () =>
    mapRef.current?.scrollIntoView?.({
      behavior: motionReduced() ? 'auto' : 'smooth',
      block: 'start',
    })

  const letItRain = () => {
    const after = rain(state)
    setReport({ lines: rainReport(state, after), before: waterQuality(state) })
    setState(after)
    setSelectedId(null)
    playSound('water')
    if (!motionReduced()) {
      // The same facts the rain report is written from.
      setSurge({ id: after.history.length, trash: after.waste, muddy: after.erosion })
      setRaining(true)
      // The button sits below the map, so bring the rain into view.
      showMap()
    }

    if (!isFinished(after)) return
    if (isWon(after)) void saveGame(after)
    else recordLoss(toAttempt(play, after))
  }

  const header = (
    <header className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <BackLink href={exitHref} label={t('Kembali ke Pengantar')} onNavigate={exit.onNavigate(exitHref)} />
        <SoundToggle floating={false} />
      </div>
      <p className="inline-block rounded-full border border-amber-400/60 px-3 py-1 text-xs font-bold text-amber-400">
        {t('DATA SIMULASI')}
      </p>
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
    </header>
  )

  const water = waterQuality(state)
  const finished = isFinished(state)
  const round = state.history.length + 1
  const selected = PLACES.find((place) => place.id === selectedId) ?? null

  // Once the result is shown, a loss marks only the sources still feeding the river.
  const showResult = finished && !report
  const stillActive: Partial<Record<StageBAction, boolean>> = {
    angkut: state.waste,
    edukasi: state.waste && !state.educated,
    ipal: state.sewage,
    tanam: state.erosion,
  }
  const marked = !showResult
    ? PLACES.filter((place) => isProblem(state, place.action))
    : isWon(state)
      ? []
      : PLACES.filter((place) => stillActive[place.action])

  const hotspots: MapHotspot[] = marked.map(
    (place) => ({
      id: place.id,
      kind: 'waste',
      icon: place.icon,
      row: place.row,
      col: place.col,
      label: place.name,
      description: place.clue,
      metric: null,
      recommendedAction: place.effect,
      severity: 50,
      level: showResult ? 'critical' : 'warning',
      metricValue: water,
    })
  )

  return (
    <main className="min-h-screen p-4 sm:p-6">
    <div className="mx-auto max-w-3xl space-y-4">
      <AchievementToast achievements={achievements} />
      {header}

      <div className={card}>
        <div className="flex justify-between gap-3 text-sm font-bold text-foreground">
          <span data-testid="round">{report
              ? t('Hujan ronde {round}', { round: state.history.length })
              : finished
                ? t('Selesai')
                : t('Ronde {round} dari {total}', { round, total: ROUNDS })}</span>
          <span data-testid="coins">🪙 {t('{coins} koin', { coins: shownCoins })}</span>
        </div>
        <div className="mt-2 flex justify-between text-sm text-foreground">
          <span>{t('Kualitas air')}</span>
          <span data-testid="water">
            {t('{value} / target {target}', { value: shownWater, target: WATER_TARGET })}
          </span>
        </div>
        <div
          className="relative mt-1 h-3 overflow-hidden rounded-full bg-black/30"
          role="progressbar"
          aria-label={t('Kualitas air')}
          aria-valuenow={water}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full ${water >= WATER_TARGET ? 'bg-emerald-400' : 'bg-amber-400'}`}
            style={{ width: `${shownWater}%` }}
          />
          <div className="absolute top-0 h-full w-0.5 bg-white" style={{ left: `${WATER_TARGET}%` }} />
        </div>
      </div>

      <div
        ref={mapRef}
        data-testid="river-map"
        data-grove={riverGrove(state.planted, state.rooted).size}
        data-surge={surge ? [surge.trash && 'trash', surge.muddy && 'muddy'].filter(Boolean).join(' ') : undefined}
        className="relative h-64 overflow-hidden rounded-2xl border border-[var(--border-card)] sm:h-80">
        <IsometricMap
          pollution={15 + (state.waste ? 45 : 0) + (state.sewage ? 30 : 0)}
          biodiversity={state.aerated ? 45 : 20}
          waterQuality={water}
          trees={state.rooted ? 40 : 20}
          grove={riverGrove(state.planted, state.rooted)}
          hotspots={hotspots}
          selectedHotspotId={selectedId}
          onHotspotClick={(hotspot) => !finished && !report && setSelectedId(hotspot.id)}
          onAction={registerTrigger}
          surge={surge}
        />
        {raining && <RainOverlay key={surge?.id} onDone={() => setRaining(false)} />}
      </div>

      {report ? (
        <section className={`${card} space-y-3`} data-testid="rain-report" aria-live="polite">
          <h2 className="text-lg font-bold text-foreground">🌧️ {t('Hujan turun')}</h2>
          <p className="text-sm text-[var(--text-muted)]">
            {t('Kualitas air')}: {report.before} → {water}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-base text-foreground">
            {report.lines.map((line) => (
              <li key={line}>{t(line)}</li>
            ))}
          </ul>
          <button type="button" className={primary} onClick={() => {
              setReport(null)
              if (finished) showMap()
            }}
          >
            {finished ? t('Lihat hasil') : t('Lanjut ke ronde {round}', { round })}
          </button>
        </section>
      ) : finished ? (
        <section className={`${card} space-y-3`} data-testid="result">
          {isWon(state) && <Celebration icons={['🌿', '🐟', '💧']} />}
          <h2 className="feedback-pop text-xl font-bold text-foreground">
            {isWon(state) ? t('🎉 Sungai pulih!') : t('Sungai belum pulih')}
          </h2>
          {!isWon(state) && (
            <ul className="list-disc space-y-1 pl-5 text-foreground">
              {state.waste && <li className="result-in" style={{ animationDelay: '0.2s' }}>{t('Sampah masih masuk ke sungai.')}</li>}
              {state.sewage && <li className="result-in" style={{ animationDelay: '0.5s' }}>{t('Limbah rumah belum diolah.')}</li>}
              {state.erosion && <li className="result-in" style={{ animationDelay: '0.8s' }}>{t('Tebing masih tergerus hujan.')}</li>}
            </ul>
          )}
          {save && (
            <div className="space-y-2" data-testid="save-status" aria-live="polite">
              <p className="text-sm text-foreground">{t(SAVE_MESSAGES[save.state])}</p>
              {save.state === 'error' && (
                <>
                  {save.message && <p className="text-sm text-amber-400">{t(save.message)}</p>}
                  <button type="button" className={primary} onClick={() => void saveGame(state)}>
                    {t('🔄 Coba Simpan Lagi')}
                  </button>
                </>
              )}
            </div>
          )}
          <div className="text-sm text-[var(--text-muted)]">
            {state.history.map((actions, index) => (
              <p key={index}>
                {t('Ronde {round}', { round: index + 1 })}:{' '}
                {actions
                  .map((action) => t(PLACES.find((place) => place.action === action)!.actionLabel))
                  .join(', ') || t('tidak ada tindakan')}
              </p>
            ))}
          </div>
          <p className="rounded-xl border border-[var(--border-card)] p-3 text-foreground">
            {t('💬 Diskusikan: mengapa sampah bisa kembali setelah diangkut? Mengapa pohon tidak langsung menahan tanah?')}
          </p>
          {isWon(state) && (
            <Link href={`/learn/${regionId}/${level}`} onNavigate={exit.onNavigate(`/learn/${regionId}/${level}`)} className={`${primary} block text-center`}>
              {t('📝 Kuis dan refleksi')}
            </Link>
          )}
          <button type="button" className={isWon(state) ? secondary : primary} onClick={() => exit.confirm(restart)}>
            {t('Coba lagi')}
          </button>
          <Link href={`/mission/${regionId}`} onNavigate={exit.onNavigate(`/mission/${regionId}`)} className={secondary}>
            {t('Kembali ke Daftar Misi')}
          </Link>
          <Link href="/feedback" onNavigate={exit.onNavigate('/feedback')} className={secondary}>
            {t('💬 Beri Masukan')}
          </Link>
        </section>
      ) : (
        <>
          {round === 1 && !selected && state.current.length === 0 && (
            <p className={`${card} text-sm text-foreground`}>
              {t('Target: kualitas air minimal {target} dalam {rounds} ronde. Dana tidak cukup untuk semuanya, jadi pilih dengan cermat.', { target: WATER_TARGET, rounds: ROUNDS })}
            </p>
          )}
          <p className="text-sm font-bold text-foreground" data-testid="guide">
            {!selected
              ? t('Ketuk sebuah lokasi untuk menyelidikinya.')
              : t('Baca petunjuknya, lalu putuskan. Kalau rencanamu selesai, turunkan hujan.')}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {PLACES.map((place) => (
              <button
                key={place.id}
                type="button"
                aria-pressed={place.id === selectedId}
                onClick={() => setSelectedId(place.id)}
                className={`min-h-14 rounded-xl border p-2 text-sm font-semibold text-foreground ${
                  place.id === selectedId
                    ? 'border-emerald-400 bg-emerald-500/20'
                    : 'border-[var(--border-card)] bg-[var(--bg-card)]/70'
                }`}
              >
                <span aria-hidden="true">{place.icon}</span> {t(place.name)}
                {state.current.includes(place.action) && (
                  <span className="block text-xs">{t('✓ dikerjakan')}</span>
                )}
              </button>
            ))}
          </div>

          {selected && (
            <section className={`${card} space-y-3`}>
              <p className="text-base text-foreground">{t(selected.clue)}</p>
              <button
                type="button"
                className={primary}
                disabled={blockedReason(state, selected.action) !== null}
                onClick={() => act(selected)}
              >
                {blockedReason(state, selected.action) === 'done'
                  ? t(selected.doneLabel)
                  : `${t(selected.actionLabel)} · ${t('{coins} koin', { coins: ACTION_COST[selected.action] })}`}
              </button>
              {blockedReason(state, selected.action) === 'coins' && (
                <p className="text-sm text-amber-400">{t('Dana ronde ini tidak cukup.')}</p>
              )}
            </section>
          )}

          <button
            type="button"
            className="min-h-12 w-full rounded-xl border-2 border-sky-400 px-4 py-3 text-base font-bold text-foreground"
            onClick={letItRain}
          >
            {t('🌧️ Turunkan hujan')}
          </button>
        </>
      )}
    </div>
      {/* Not while the win is still being saved, or has failed to. */}
      <FeedbackPopup when={showResult && isWon(state) && save?.state !== 'saving' && save?.state !== 'error'} />
      {exit.dialog}
    </main>
  )
}
