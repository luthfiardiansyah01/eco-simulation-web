'use client'

import { useCallback, useRef, useState } from 'react'
import AchievementToast from '@/components/game/AchievementToast'
import IsometricMap, { type MapActionTrigger } from '@/components/game/IsometricMap'
import { SAVE_MESSAGES, useRoundsSave } from '@/components/game/useRoundsSave'
import { BackLink } from '@/components/layout/Navigation'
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
  type L2Action,
  type L2Level,
  type L2State,
} from '@/lib/gameplay/stage-l2'
import type { RoundsAttempt } from '@/lib/supabase/progress'
import type { GameAction } from '@/types'

// Prototype copy is Indonesian only; translate it when it moves into the game.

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
    row: 0,
    col: 5,
    actions: ['drone'],
    clue: (state) =>
      state.mapped
        ? `Peta drone: penebangan ada di ${BLOCK_NAMES[state.logged]}.`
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

const actionName = (action: L2Action) =>
  action.startsWith('patroli')
    ? `${ACTIONS[action].label} ke ${BLOCK_NAMES[Number(action.slice(-1)) as Block]}`
    : ACTIONS[action].label

const LEVELS: { id: L2Level; label: string; hint: string }[] = [
  { id: 'mudah', label: 'Mudah', hint: 'Dana lebih banyak' },
  { id: 'normal', label: 'Normal', hint: 'Dana cukup' },
  { id: 'sulit', label: 'Sulit', hint: 'Dana sangat ketat' },
]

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
const primary =
  'min-h-12 w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-bold text-emerald-950 disabled:cursor-not-allowed disabled:opacity-40'

export default function ForestSeasonsPrototype() {
  const [state, setState] = useState<L2State | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [report, setReport] = useState<{ lines: string[]; before: number } | null>(null)
  const triggerRef = useRef<MapActionTrigger | null>(null)
  const [play, setPlay] = useState<Play | null>(null)
  const { save, achievements, saveWin, recordLoss, reset } = useRoundsSave('submit_stage_l2', () =>
    !state || !play || isL2Finished(state) || l2AttemptActions(state).length === 0
      ? null
      : toAttempt(play, state)
  )

  const saveGame = async (won: L2State) => {
    if (play) await saveWin(toAttempt(play, won), { treesPlanted: 100, pollutionLevel: 100 })
  }

  const registerTrigger = useCallback((trigger: MapActionTrigger) => {
    triggerRef.current = trigger
  }, [])

  const start = (level: L2Level) => {
    const next = newPlay()
    setPlay(next)
    reset()
    setState(startL2(level, blockForAttempt(next.id)))
    setSelectedId(null)
    setReport(null)
  }

  const act = (action: L2Action) => {
    if (!state || l2Blocked(state, action)) return
    setState(applyL2(state, action))
    triggerRef.current?.(ACTIONS[action].effect)
  }

  const finishSeason = () => {
    if (!state) return
    const after = endSeason(state)
    setReport({ lines: seasonReport(state, after), before: habitat(state) })
    setState(after)
    setSelectedId(null)

    if (!isL2Finished(after) || !play) return
    if (isL2Won(after)) void saveGame(after)
    else recordLoss(toAttempt(play, after))
  }

  const header = (
    <header className="space-y-2">
      <BackLink href="/" label="Kembali ke Menu" />
      <p className="inline-block rounded-full border border-amber-400/60 px-3 py-1 text-xs font-bold text-amber-400">
        PROTOTIPE · DATA SIMULASI
      </p>
      <h1 className="text-2xl font-bold text-foreground">Kembalikan Rumah Satwa</h1>
    </header>
  )

  if (!state) {
    return (
      <div className="space-y-4">
        {header}
        <div className={`${card} space-y-2 text-base text-foreground`}>
          <p>Hutan dibalak dan satwa pergi. Target: habitat satwa minimal {HABITAT_TARGET}.</p>
          <p>Kamu punya {SEASONS} musim. Cari tahu dulu, lindungi, lalu pulihkan.</p>
          <p>Dana terbatas, jadi pilih dengan cermat.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {LEVELS.map((level) => (
            <button key={level.id} type="button" onClick={() => start(level.id)} className={primary}>
              Mulai {level.label}
              <span className="block text-xs font-normal">{level.hint}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const score = habitat(state)
  const finished = isL2Finished(state)
  const season = state.history.length + 1
  const selected = PLACES.find((place) => place.id === selectedId) ?? null

  const hotspots: MapHotspot[] = PLACES.map((place) => ({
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
    level: state.mapped && place.id === `blok${state.logged}` ? 'critical' : 'watch',
    metricValue: score,
  }))

  return (
    <div className="space-y-4">
      <AchievementToast achievements={achievements} />
      {header}

      <div className={card}>
        <div className="flex justify-between gap-3 text-sm font-bold text-foreground">
          <span data-testid="season">
            {report
              ? `Akhir musim ${state.history.length}`
              : finished
                ? 'Selesai'
                : `Musim ${season} dari ${SEASONS}`}
          </span>
          <span data-testid="coins">🪙 {state.coins} koin</span>
        </div>
        <div className="mt-2 flex justify-between text-sm text-foreground">
          <span>Habitat satwa</span>
          <span data-testid="habitat">
            {score} / target {HABITAT_TARGET}
          </span>
        </div>
        <div
          className="relative mt-1 h-3 overflow-hidden rounded-full bg-black/30"
          role="progressbar"
          aria-label="Habitat satwa"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full ${score >= HABITAT_TARGET ? 'bg-emerald-400' : 'bg-amber-400'}`}
            style={{ width: `${score}%` }}
          />
          <div className="absolute top-0 h-full w-0.5 bg-white" style={{ left: `${HABITAT_TARGET}%` }} />
        </div>
      </div>

      <div className="h-64 overflow-hidden rounded-2xl border border-[var(--border-card)] sm:h-80">
        <IsometricMap
          pollution={20}
          biodiversity={score}
          waterQuality={70}
          trees={state.forest === 'bare' ? 5 : 70}
          hotspots={hotspots}
          selectedHotspotId={selectedId}
          onHotspotClick={(hotspot) => !finished && !report && setSelectedId(hotspot.id)}
          onAction={registerTrigger}
        />
      </div>

      {report ? (
        <section className={`${card} space-y-3`} data-testid="season-report" aria-live="polite">
          <h2 className="text-lg font-bold text-foreground">🍂 Musim berganti</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Habitat satwa: {report.before} → {score}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-base text-foreground">
            {report.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <button type="button" className={primary} onClick={() => setReport(null)}>
            {finished ? 'Lihat hasil' : `Lanjut ke musim ${season}`}
          </button>
        </section>
      ) : finished ? (
        <section className={`${card} space-y-3`} data-testid="result">
          <h2 className="text-xl font-bold text-foreground">
            {isL2Won(state) ? '🎉 Satwa kembali!' : 'Hutan belum pulih'}
          </h2>
          {!isL2Won(state) && (
            <ul className="list-disc space-y-1 pl-5 text-foreground">
              {!state.livelihood && <li>Warga belum punya usaha lain, jadi pembalakan akan kembali.</li>}
              {!(state.forest === 'asli' && state.age >= 2) && (
                <li>Belum ada pohon asli yang cukup besar untuk satwa.</li>
              )}
            </ul>
          )}
          {save && (
            <div className="space-y-2" data-testid="save-status" aria-live="polite">
              <p className="text-sm text-foreground">{SAVE_MESSAGES[save.state]}</p>
              {save.state === 'error' && (
                <>
                  {save.message && <p className="text-sm text-amber-400">{save.message}</p>}
                  <button type="button" className={primary} onClick={() => void saveGame(state)}>
                    🔄 Coba Simpan Lagi
                  </button>
                </>
              )}
            </div>
          )}
          <div className="text-sm text-[var(--text-muted)]">
            {state.history.map((actions, index) => (
              <p key={index}>
                Musim {index + 1}: {actions.map(actionName).join(', ') || 'tidak ada tindakan'}
              </p>
            ))}
          </div>
          <p className="rounded-xl border border-[var(--border-card)] p-3 text-foreground">
            💬 Diskusikan: mengapa patroli saja tidak cukup? Mengapa hutan yang hijau belum tentu
            menjadi rumah satwa?
          </p>
          <button type="button" className={primary} onClick={() => setState(null)}>
            Coba lagi
          </button>
        </section>
      ) : (
        <>
          <p className="text-sm font-bold text-foreground" data-testid="guide">
            {!selected
              ? 'Ketuk sebuah lokasi untuk menyelidikinya.'
              : 'Baca petunjuknya, lalu putuskan. Kalau rencanamu selesai, akhiri musim.'}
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
                <span aria-hidden="true">{place.icon}</span> {place.name}
                {place.actions.some((action) => state.current.includes(action)) && (
                  <span className="block text-xs">✓ dikerjakan</span>
                )}
              </button>
            ))}
          </div>

          {selected && (
            <section className={`${card} space-y-3`}>
              <p className="text-base text-foreground">{selected.clue(state)}</p>
              {selected.actions.map((action) => (
                <button
                  key={action}
                  type="button"
                  className={primary}
                  disabled={l2Blocked(state, action) !== null}
                  onClick={() => act(action)}
                >
                  {l2Blocked(state, action) === 'done'
                    ? ACTIONS[action].done
                    : `${ACTIONS[action].label} · ${L2_COST[action]} koin`}
                </button>
              ))}
              {selected.actions.every((action) => l2Blocked(state, action) === 'coins') && (
                <p className="text-sm text-amber-400">Dana musim ini tidak cukup.</p>
              )}
            </section>
          )}

          <button
            type="button"
            className="min-h-12 w-full rounded-xl border-2 border-sky-400 px-4 py-3 text-base font-bold text-foreground"
            onClick={finishSeason}
          >
            🍂 Akhiri musim
          </button>
        </>
      )}
    </div>
  )
}
