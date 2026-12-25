'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SoundToggle from '@/components/audio/SoundToggle'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import AchievementToast from '@/components/game/AchievementToast'
import Celebration from '@/components/game/Celebration'
import IsometricMap, { type MapActionTrigger } from '@/components/game/IsometricMap'
import { useRollingNumber } from '@/components/game/use-rolling-number'
import { forestGrove } from '@/lib/gameplay/grove'
import { motionReduced } from '@/lib/motion'
import FeedbackPopup from '@/components/feedback/FeedbackPopup'
import { SAVE_MESSAGES, useRoundsSave } from '@/components/game/useRoundsSave'
import { useExitGuard } from '@/components/game/useExitGuard'
import { BackLink } from '@/components/layout/Navigation'
import type { Difficulty } from '@/lib/gameplay/difficulty'
import type { MapHotspot } from '@/lib/gameplay/hotspots'
import { newAttemptId } from '@/lib/gameplay/session'
import {
  BLOCK_NAMES,
  HABITAT_TARGET,
  L2_COST,
  L2_SERVER_DIFFICULTY,
  SEASONS,
  applyL2,
  blockForAttempt,
  endSeason,
  habitat,
  isL2Finished,
  isL2Won,
  l2AttemptActions,
  l2Blocked,
  seasonReport,
  startL2,
  type Block,
  type ReportLine,
  type L2Action,
  type L2Level,
  type L2State,
} from '@/lib/gameplay/stage-l2'
import type { RoundsAttempt } from '@/lib/supabase/progress'
import type { GameAction } from '@/types'

type Place = {
  id: string
  name: string
  icon: string
  row: number
  col: number
  actions: L2Action[]
  clue: (state: L2State) => string
}

const blockClue = (block: Block) => (state: L2State) => {
  if (!state.mapped) return 'Warga mendengar suara gergaji di hutan, tetapi belum jelas di blok mana.'
  return state.logged === block
    ? 'Drone melihat penebangan di blok ini.'
    : 'Drone tidak melihat penebangan di blok ini.'
}

const PLACES: Place[] = [
  {
    id: 'pos',
    name: 'Pos pemantau',
    icon: '🚁',
    row: 6,
    col: 7,
    actions: ['drone'],
    clue: (state) =>
      state.mapped
        ? 'Peta drone: penebangan ada di {block}.'
        : 'Dari sini drone bisa memotret seluruh hutan.',
  },
  { id: 'blok1', name: BLOCK_NAMES[1], icon: '💧', row: 0, col: 1, actions: ['patroli1'], clue: blockClue(1) },
  { id: 'blok2', name: BLOCK_NAMES[2], icon: '⛰️', row: 2, col: 2, actions: ['patroli2'], clue: blockClue(2) },
  { id: 'blok3', name: BLOCK_NAMES[3], icon: '🌳', row: 4, col: 2, actions: ['patroli3'], clue: blockClue(3) },
  {
    id: 'kampung',
    name: 'Kampung',
    icon: '🏠',
    row: 1,
    col: 6,
    actions: ['usaha'],
    clue: () => 'Sebagian warga menebang pohon karena tidak punya penghasilan lain.',
  },
  {
    id: 'lahan',
    name: 'Lahan gundul',
    icon: '🌱',
    row: 6,
    col: 2,
    actions: ['asli', 'cepat'],
    clue: () =>
      'Satwa kehilangan rumah. Pohon asli butuh dua musim; pohon cepat tumbuh langsung hijau.',
  },
]

const ACTIONS: Record<L2Action, { label: string; done: string; effect: GameAction }> = {
  drone: { label: 'Terbangkan drone', done: 'Hutan sudah dipetakan', effect: 'deploy_drone' },
  patroli1: { label: 'Kirim patroli', done: 'Patroli sudah bertugas musim ini', effect: 'analyze_area' },
  patroli2: { label: 'Kirim patroli', done: 'Patroli sudah bertugas musim ini', effect: 'analyze_area' },
  patroli3: { label: 'Kirim patroli', done: 'Patroli sudah bertugas musim ini', effect: 'analyze_area' },
  usaha: { label: 'Bantu usaha lain untuk warga', done: 'Warga sudah dibantu', effect: 'return_base' },
  asli: { label: 'Tanam pohon asli', done: 'Lahan sudah ditanami', effect: 'plant_tree' },
  cepat: { label: 'Tanam pohon cepat tumbuh', done: 'Lahan sudah ditanami', effect: 'plant_tree' },
}

/** Whether a place still needs attention, so the map only marks those. */
function needsAttention(state: L2State, place: Place): boolean {
  if (place.id === 'pos') return !state.mapped
  if (place.id === 'kampung') return !state.livelihood
  if (place.id === 'lahan') return state.forest === 'bare'
  // Every block is a suspect until the drone has found the right one.
  return !state.livelihood && (!state.mapped || place.id === `blok${state.logged}`)
}

const ACTION_SOUNDS: Record<L2Action, 'drone' | 'map' | 'plant'> = {
  drone: 'drone',
  patroli1: 'map',
  patroli2: 'map',
  patroli3: 'map',
  usaha: 'map',
  asli: 'plant',
  cepat: 'plant',
}

const LEVEL_OF: Record<Difficulty, L2Level> = { easy: 'mudah', normal: 'normal', hard: 'sulit' }

/** One play-through. The logged block follows from its id, so it differs each game. */
type Play = { id: string; startedAt: number }

const newPlay = (): Play => ({ id: newAttemptId(), startedAt: Date.now() })

function toAttempt(play: Play, state: L2State): RoundsAttempt {
  return {
    id: play.id,
    difficulty: L2_SERVER_DIFFICULTY[state.level],
    actions: l2AttemptActions(state),
    durationSeconds: Math.round((Date.now() - play.startedAt) / 1000),
  }
}

const card = 'rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]/70 p-4'
const secondary =
  'block min-h-12 w-full rounded-xl border border-[var(--border-card)] px-4 py-3 text-center text-base font-bold text-foreground'
const primary =
  'min-h-12 w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-bold text-emerald-950 disabled:cursor-not-allowed disabled:opacity-40'

export default function ForestSeasonsGame({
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
  const [play, setPlay] = useState(newPlay)
  const [state, setState] = useState(() => startL2(LEVEL_OF[difficulty], blockForAttempt(play.id)))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [report, setReport] = useState<{ lines: ReportLine[]; before: number } | null>(null)
  const triggerRef = useRef<MapActionTrigger | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const shownHabitat = useRollingNumber(habitat(state))
  const shownCoins = useRollingNumber(state.coins)
  const { save, achievements, saveWin, recordLoss, reset } = useRoundsSave('submit_stage_l2', () =>
    isL2Finished(state) || l2AttemptActions(state).length === 0 ? null : toAttempt(play, state)
  )

  const exitHref = `/briefing/${regionId}/${level}?difficulty=${difficulty}`
  const exit = useExitGuard(
    save?.state === 'error'
      ? 'unsaved'
      : !isL2Finished(state) && l2AttemptActions(state).length > 0
        ? 'unfinished'
        : null,
    exitHref
  )

  useEffect(() => {
    startAmbience()
    return () => stopAmbience()
  }, [startAmbience, stopAmbience])

  const registerTrigger = useCallback((trigger: MapActionTrigger) => {
    triggerRef.current = trigger
  }, [])

  const saveGame = async (won: L2State) => {
    const saved = await saveWin(toAttempt(play, won), { treesPlanted: 100, pollutionLevel: 100 })
    if (saved) playSound('missionComplete')
  }

  const restart = () => {
    playSound('click')
    const next = newPlay()
    setPlay(next)
    setState(startL2(LEVEL_OF[difficulty], blockForAttempt(next.id)))
    setSelectedId(null)
    setReport(null)
    reset()
  }

  const act = (action: L2Action) => {
    if (l2Blocked(state, action)) return
    setState(applyL2(state, action))
    triggerRef.current?.(ACTIONS[action].effect)
    playSound(ACTION_SOUNDS[action])
  }

  const finishSeason = () => {
    const after = endSeason(state)
    setReport({ lines: seasonReport(state, after), before: habitat(state) })
    setState(after)
    setSelectedId(null)
    playSound('click')

    if (!isL2Finished(after)) return
    if (isL2Won(after)) void saveGame(after)
    else recordLoss(toAttempt(play, after))
  }

  const blockName = (block: Block) => t(BLOCK_NAMES[block])
  const actionName = (action: L2Action) =>
    action.startsWith('patroli')
      ? t('{action} ke {block}', {
          action: t(ACTIONS[action].label),
          block: blockName(Number(action.slice(-1)) as Block),
        })
      : t(ACTIONS[action].label)

  const score = habitat(state)
  const finished = isL2Finished(state)
  const season = state.history.length + 1
  const selected = PLACES.find((place) => place.id === selectedId) ?? null

  // Once the result is shown, a loss marks only what is still missing.
  const showResult = finished && !report
  const stillMissing: Record<string, boolean> = {
    kampung: !state.livelihood,
    lahan: !(state.forest === 'asli' && state.age >= 2),
  }
  const marked = !showResult
    ? PLACES.filter((place) => needsAttention(state, place))
    : isL2Won(state)
      ? []
      : PLACES.filter((place) => stillMissing[place.id])

  const hotspots: MapHotspot[] = marked.map(
    (place) => ({
      id: place.id,
      kind: 'logging',
      icon: place.icon,
      row: place.row,
      col: place.col,
      label: place.name,
      description: '',
      metric: null,
      recommendedAction: ACTIONS[place.actions[0]].effect,
      severity: 50,
      // The mapped block stands out once the drone has found it.
      level:
        showResult || (state.mapped && place.id === `blok${state.logged}`) ? 'critical' : 'watch',
      metricValue: score,
    })
  )

  return (
    <main className="min-h-screen p-4 sm:p-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <AchievementToast achievements={achievements} />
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

        <div className={card}>
          <div className="flex justify-between gap-3 text-sm font-bold text-foreground">
            <span data-testid="season">
              {report
                ? t('Akhir musim {season}', { season: state.history.length })
                : finished
                  ? t('Selesai')
                  : t('Musim {season} dari {total}', { season, total: SEASONS })}
            </span>
            <span data-testid="coins">🪙 {t('{coins} koin', { coins: shownCoins })}</span>
          </div>
          <div className="mt-2 flex justify-between text-sm text-foreground">
            <span>{t('Habitat satwa')}</span>
            <span data-testid="habitat">
              {t('{value} / target {target}', { value: shownHabitat, target: HABITAT_TARGET })}
            </span>
          </div>
          <div
            className="relative mt-1 h-3 overflow-hidden rounded-full bg-black/30"
            role="progressbar"
            aria-label={t('Habitat satwa')}
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full ${score >= HABITAT_TARGET ? 'bg-emerald-400' : 'bg-amber-400'}`}
              style={{ width: `${shownHabitat}%` }}
            />
            <div className="absolute top-0 h-full w-0.5 bg-white" style={{ left: `${HABITAT_TARGET}%` }} />
          </div>
        </div>

        <div
          ref={mapRef}
          data-testid="forest-map"
          data-grove={forestGrove(state.forest, state.age).size}
          className="h-64 overflow-hidden rounded-2xl border border-[var(--border-card)] sm:h-80"
        >
          <IsometricMap
            pollution={20}
            biodiversity={score}
            waterQuality={70}
            trees={state.forest === 'bare' ? 5 : state.forest === 'cepat' ? 35 : 20 + state.age * 25}
            grove={forestGrove(state.forest, state.age)}
            hotspots={hotspots}
            selectedHotspotId={selectedId}
            onHotspotClick={(hotspot) => !finished && !report && setSelectedId(hotspot.id)}
            onAction={registerTrigger}
          />
        </div>

        {report ? (
          <section className={`${card} space-y-3`} data-testid="season-report" aria-live="polite">
            <h2 className="text-lg font-bold text-foreground">🍂 {t('Musim berganti')}</h2>
            <p className="text-sm text-[var(--text-muted)]">
              {t('Habitat satwa')}: {report.before} → {score}
            </p>
            <ul className="list-disc space-y-1 pl-5 text-base text-foreground">
              {report.lines.map((line) => (
                <li key={line.text}>
                  {t(line.text, line.block ? { block: blockName(line.block) } : undefined)}
                </li>
              ))}
            </ul>
            <button type="button" className={primary} onClick={() => {
                setReport(null)
                if (finished) {
                  mapRef.current?.scrollIntoView?.({
                    behavior: motionReduced() ? 'auto' : 'smooth',
                    block: 'start',
                  })
                }
              }}
            >
              {finished ? t('Lihat hasil') : t('Lanjut ke musim {season}', { season })}
            </button>
          </section>
        ) : finished ? (
          <section className={`${card} space-y-3`} data-testid="result">
            {isL2Won(state) && <Celebration icons={['🌳', '🦜', '🌿']} />}
            <h2 className="feedback-pop text-xl font-bold text-foreground">
              {isL2Won(state) ? t('🎉 Satwa kembali!') : t('Hutan belum pulih')}
            </h2>
            {!isL2Won(state) && (
              <ul className="list-disc space-y-1 pl-5 text-foreground">
                {!state.livelihood && (
                  <li className="result-in" style={{ animationDelay: '0.2s' }}>{t('Warga belum punya usaha lain, jadi pembalakan akan kembali.')}</li>
                )}
                {!(state.forest === 'asli' && state.age >= 2) && (
                  <li className="result-in" style={{ animationDelay: '0.5s' }}>{t('Belum ada pohon asli yang cukup besar untuk satwa.')}</li>
                )}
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
                  {t('Musim {season}', { season: index + 1 })}:{' '}
                  {actions.map(actionName).join(', ') || t('tidak ada tindakan')}
                </p>
              ))}
            </div>
            <p className="rounded-xl border border-[var(--border-card)] p-3 text-foreground">
              {t('💬 Diskusikan: mengapa patroli saja tidak cukup? Mengapa hutan yang hijau belum tentu menjadi rumah satwa?')}
            </p>
            {isL2Won(state) && (
              <Link href={`/learn/${regionId}/${level}`} onNavigate={exit.onNavigate(`/learn/${regionId}/${level}`)} className={`${primary} block text-center`}>
                {t('📝 Kuis dan refleksi')}
              </Link>
            )}
            <button type="button" className={isL2Won(state) ? secondary : primary} onClick={() => exit.confirm(restart)}>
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
            {season === 1 && !selected && state.current.length === 0 && (
              <p className={`${card} text-sm text-foreground`}>
                {t('Target: habitat satwa minimal {target} dalam {seasons} musim. Cari tahu dulu, lindungi, lalu pulihkan.', { target: HABITAT_TARGET, seasons: SEASONS })}
              </p>
            )}
            <p className="text-sm font-bold text-foreground" data-testid="guide">
              {!selected
                ? t('Ketuk sebuah lokasi untuk menyelidikinya.')
                : t('Baca petunjuknya, lalu putuskan. Kalau rencanamu selesai, akhiri musim.')}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                  {place.actions.some((action) => state.current.includes(action)) && (
                    <span className="block text-xs">{t('✓ dikerjakan')}</span>
                  )}
                </button>
              ))}
            </div>

            {selected && (
              <section className={`${card} space-y-3`}>
                <p className="text-base text-foreground">
                  {t(selected.clue(state), { block: blockName(state.logged) })}
                </p>
                {selected.actions.map((action) => (
                  <button
                    key={action}
                    type="button"
                    className={primary}
                    disabled={l2Blocked(state, action) !== null}
                    onClick={() => act(action)}
                  >
                    {l2Blocked(state, action) === 'done'
                      ? t(ACTIONS[action].done)
                      : `${t(ACTIONS[action].label)} · ${t('{coins} koin', { coins: L2_COST[action] })}`}
                  </button>
                ))}
                {selected.actions.every((action) => l2Blocked(state, action) === 'coins') && (
                  <p className="text-sm text-amber-400">{t('Dana musim ini tidak cukup.')}</p>
                )}
              </section>
            )}

            <button
              type="button"
              className="min-h-12 w-full rounded-xl border-2 border-sky-400 px-4 py-3 text-base font-bold text-foreground"
              onClick={finishSeason}
            >
              {t('🍂 Akhiri musim')}
            </button>
          </>
        )}
      </div>
      {/* Not while the win is still being saved, or has failed to. */}
      <FeedbackPopup when={showResult && isL2Won(state) && save?.state !== 'saving' && save?.state !== 'error'} />
      {exit.dialog}
    </main>
  )
}
