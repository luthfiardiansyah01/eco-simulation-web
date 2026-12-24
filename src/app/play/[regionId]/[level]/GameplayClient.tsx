'use client'

import { useState, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { findLesson } from '@/data/lessons'
import { MISSIONS } from '@/data/regions'
import { ACTION_CAUSES, METRIC_NAMES, describeChanges, type Change } from '@/lib/gameplay/effects'
import { useRouter } from 'next/navigation'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Mission, EnvironmentStatus, EventLog, GameAction, Achievement, ObjectiveMetric } from '@/types'
import {
  recordIncompleteAttempt,
  submitCompletedAttempt,
  type CompleteMissionResult,
} from '@/lib/supabase/progress'
import { createAttemptTracker, type AttemptRecord } from '@/lib/gameplay/session'
import { checkAndUnlockAchievements } from '@/lib/supabase/achievements'
import {
  canAdvanceObjective,
  formatObjectiveProgress,
  isActionUseful,
  isObjectiveComplete,
  missionProgressPercent,
  objectiveTarget,
} from '@/lib/gameplay/objectives'
import AchievementToast from '@/components/game/AchievementToast'
import GameGuide from '@/components/game/GameGuide'
import GuestProgressBanner from '@/components/auth/GuestProgressBanner'
import IsometricMap, { type MapActionTrigger } from '@/components/game/IsometricMap'
import SoundToggle from '@/components/audio/SoundToggle'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import type { SoundName } from '@/lib/audio/sound-engine'
import {
  DIFFICULTIES,
  getStartingStatus,
  type Difficulty,
} from '@/lib/gameplay/difficulty'
import {
  ACTION_COSTS,
  applyAction,
  canAfford,
  formatCost,
} from '@/lib/gameplay/actions'
import {
  hotspotLevelColor,
  hotspotLevelLabel,
  type MapHotspot,
} from '@/lib/gameplay/hotspots'
import { isActionRelevant, nextStep, openHotspots } from '@/lib/gameplay/guidance'

type ActionDefinition = { emoji: string; label: string; action: GameAction }
type SaveState = 'idle' | 'saving' | 'saved' | 'guest' | 'error'
type ActionFeedback = {
  id: number
  emoji: string
  label: string
  detail?: string
}

const ACTIONS: ActionDefinition[] = [
  { emoji: '🗑️', label: 'Bersihkan',   action: 'clean_waste'  },
  { emoji: '🌱', label: 'Tanam Pohon', action: 'plant_tree'   },
  { emoji: '🔬', label: 'Scan Air',    action: 'scan_water'   },
  { emoji: '🚁', label: 'Drone',       action: 'deploy_drone' },
  { emoji: '💧', label: 'Filter',      action: 'build_filter' },
]

const METRIC_LABELS: Record<ObjectiveMetric, string> = {
  pollution: 'Polusi',
  biodiversity: 'Bio',
  waterQuality: 'Air',
  fishPopulation: 'Ikan',
  trees: 'Pohon',
  drones: 'Drone',
}

const ACTION_SOUNDS: Record<GameAction, SoundName> = {
  clean_waste: 'clean',
  plant_tree: 'plant',
  scan_water: 'water',
  deploy_drone: 'drone',
  build_filter: 'filter',
  open_map: 'map',
  analyze_area: 'map',
  return_base: 'click',
}

const INITIAL_LOGS: EventLog[] = [
  { id: '1', type: 'info', message: 'Misi dimulai. Ikuti petunjuk langkah berikutnya.', timestamp: new Date() },
]

const subscribeToNativeApp = () => () => {}
const getNativeAppSnapshot = () => Capacitor.isNativePlatform()
const getServerNativeAppSnapshot = () => false

export default function GameplayClient({
  mission,
  regionId,
  level,
  difficulty,
}: {
  mission: Mission
  regionId: string
  level: number
  difficulty: Difficulty
}) {
  const { play, startAmbience, stopAmbience } = useSound()
  const { language, t } = useI18n()
  const router = useRouter()
  const isNativeApp = useSyncExternalStore(
    subscribeToNativeApp,
    getNativeAppSnapshot,
    getServerNativeAppSnapshot
  )
  const difficultyMeta = DIFFICULTIES[difficulty]
  const initialLogs = useMemo(
    () => INITIAL_LOGS.map((log) => ({ ...log, message: t(log.message) })),
    [t]
  )
  const [status, setStatus] = useState<EnvironmentStatus>(() => getStartingStatus(mission, difficulty))
  const [logs, setLogs] = useState<EventLog[]>(initialLogs)
  const [missionComplete, setMissionComplete] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState('')
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([])
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [showGuide, setShowGuide] = useState(false)
  const [filterUses, setFilterUses] = useState(0)
  const [actionFeedback, setActionFeedback] = useState<ActionFeedback | null>(null)
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null)
  const [showWarnings, setShowWarnings] = useState(false)
  const logSeq = useRef(0)
  const feedbackSeq = useRef(0)
  const feedbackTimer = useRef<number | null>(null)
  const [lastEffect, setLastEffect] = useState<{ cause: string; changes: Change[] } | null>(null)

  // Long enough to read, short enough not to keep covering the map.
  useEffect(() => {
    if (!lastEffect) return
    const timer = window.setTimeout(() => setLastEffect(null), 6000)
    return () => window.clearTimeout(timer)
  }, [lastEffect])

  const startedRef = useRef(false)
  const completionGuardRef = useRef(false)
  const mapActionRef = useRef<MapActionTrigger | null>(null)
  const [attempt] = useState(() => createAttemptTracker(regionId, level, difficulty))
  const finishedAttemptRef = useRef<AttemptRecord | null>(null)

  const abandonAttempt = useCallback(async () => {
    const record = attempt.close()
    if (record) await recordIncompleteAttempt(record, 'abandoned')
  }, [attempt])

  // Leaving the screen mid-mission is part of the learning history too.
  useEffect(() => () => { void abandonAttempt() }, [abandonAttempt])

  const treeTarget = objectiveTarget(mission.objectives, 'trees', 50)
  const droneTarget = objectiveTarget(mission.objectives, 'drones', 5)

  const objResults = mission.objectives.map((objective) => ({
    ...objective,
    done: isObjectiveComplete(objective, status),
    progress: formatObjectiveProgress(objective, status, language),
  }))
  const progress = missionProgressPercent(mission.objectives, status)
  const canMakeProgress = ACTIONS.some(
    (definition) =>
      canAdvanceObjective(definition.action, mission.objectives, status)
      && canAfford(ACTION_COSTS[definition.action], status)
  )
  const missionFailed = !missionComplete && progress < 100 && !canMakeProgress

  const visibleActions = ACTIONS.filter((definition) =>
    isActionRelevant(definition.action, mission.objectives))
  const stepAction = missionComplete || missionFailed ? null : nextStep(mission.objectives, status)
  const step = visibleActions.find((definition) => definition.action === stepAction)
  const hotspots = useMemo(() => openHotspots(mission.objectives, status), [mission.objectives, status])
  const selectedHotspot =
    hotspots.find((hotspot) => hotspot.id === selectedHotspotId) ?? null
  const selectedHotspotAction = selectedHotspot
    ? ACTIONS.find((definition) => definition.action === selectedHotspot.recommendedAction)
    : undefined
  const hotspotActionReady = Boolean(
    selectedHotspotAction
      && canAdvanceObjective(selectedHotspotAction.action, mission.objectives, status)
      && canAfford(ACTION_COSTS[selectedHotspotAction.action], status)
      && !missionComplete
      && !missionFailed
  )
  const criticalHotspots = hotspots.filter((hotspot) => hotspot.level === 'critical').length

  // `any` lets the player turn the phone. The layout works both ways.
  function lockOrientation(orientation: 'any' | 'portrait') {
    // Native Android bridge (most reliable)
    try {
      const w = window as unknown as { AndroidOrientation?: { lock: (o: string) => void } }
      if (w.AndroidOrientation) {
        w.AndroidOrientation.lock(orientation)
        return
      }
    } catch { /* ignore */ }
    // Web fallback
    try {
      if (orientation === 'any') {
        screen.orientation?.unlock?.()
        return
      }
      if (screen.orientation && 'lock' in screen.orientation) {
        const orientationApi = screen.orientation as ScreenOrientation & {
          lock: (o: string) => Promise<void>
        }
        void orientationApi.lock(orientation).catch(() => { /* unsupported */ })
      }
    } catch { /* ignore */ }
  }

  // Allow rotation during play, restore portrait afterwards
  useEffect(() => {
    const el = document.documentElement
    el.style.setProperty('--gameplay-active', '1')

    lockOrientation('any')

    if (!startedRef.current) {
      startedRef.current = true
      play('start')
    }

    return () => {
      el.style.removeProperty('--gameplay-active')
      lockOrientation('portrait')
    }
  }, [play])

  // Keep the nature ambience scoped to the gameplay screen.
  useEffect(() => {
    startAmbience()
    return () => stopAmbience()
  }, [startAmbience, stopAmbience])

  useEffect(() => {
    if (newAchievements.length === 0) return
    const timer = setTimeout(() => setNewAchievements([]), 4000)
    return () => clearTimeout(timer)
  }, [newAchievements])

  useEffect(() => {
    if (!showExitConfirm) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowExitConfirm(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showExitConfirm])

  const pushLog = useCallback((type: EventLog['type'], message: string) => {
    logSeq.current += 1
    const entry: EventLog = {
      id: `log-${logSeq.current}`,
      type,
      message,
      timestamp: new Date(),
    }
    setLogs((prev) => [entry, ...prev].slice(0, 10))
  }, [])

  const resetMission = useCallback(() => {
    completionGuardRef.current = false
    void abandonAttempt()
    attempt.restart()
    finishedAttemptRef.current = null
    setStatus(getStartingStatus(mission, difficulty))
    setLogs(initialLogs.map((log) => ({ ...log })))
    setMissionComplete(false)
    setSaveState('idle')
    setSaveError('')
    setNewAchievements([])
    setFilterUses(0)
    setLastEffect(null)
    setSelectedHotspotId(null)
    setShowWarnings(false)
    logSeq.current = 0
    pushLog('info', t('Misi direset. Sumber daya dan lingkungan dipulihkan.'))
    play('click')
  }, [abandonAttempt, attempt, difficulty, initialLogs, mission, play, pushLog, t])

  const exitApplication = useCallback(async () => {
    play('click')
    setShowExitConfirm(false)

    if (Capacitor.isNativePlatform()) {
      // Give the history a moment to be sent before the app closes.
      await Promise.race([abandonAttempt(), new Promise((done) => setTimeout(done, 1500))])
      try {
        await App.exitApp()
        return
      } catch (error) {
        console.error('Failed to exit the app', error)
      }
    }

    // Browsers cannot close a normal tab. Fall back to the main menu.
    router.push('/')
  }, [abandonAttempt, play, router])

  const closeGuide = useCallback(() => setShowGuide(false), [])

  useEffect(() => {
    return () => {
      if (feedbackTimer.current !== null) {
        window.clearTimeout(feedbackTimer.current)
      }
    }
  }, [])

  const showActionFeedback = useCallback(
    (emoji: string, label: string, detail?: string) => {
      feedbackSeq.current += 1
      setActionFeedback({ id: feedbackSeq.current, emoji, label, detail })

      if (feedbackTimer.current !== null) {
        window.clearTimeout(feedbackTimer.current)
      }
      feedbackTimer.current = window.setTimeout(() => {
        setActionFeedback(null)
        feedbackTimer.current = null
      }, 1800)
    },
    []
  )

  const persistMission = useCallback(async (snapshot: EnvironmentStatus) => {
    setSaveState('saving')
    setSaveError('')

    let result: CompleteMissionResult
    const record = finishedAttemptRef.current
    if (!record) return

    try {
      result = await submitCompletedAttempt(record, {
        pollutionFinal: snapshot.pollution,
        biodiversityFinal: snapshot.biodiversity,
        waterQualityFinal: snapshot.waterQuality,
        fishPopulationFinal: snapshot.fishPopulation,
        treesPlanted: snapshot.trees,
        dronesDeployed: snapshot.drones,
      })
    } catch (error) {
      console.error('Failed to save mission progress', error)
      completionGuardRef.current = false
      setSaveState('error')
      setSaveError(t('Koneksi gagal saat menyimpan progres. Coba lagi.'))
      play('error')
      return
    }

    if (!result.ok) {
      setSaveState(result.reason === 'guest' ? 'guest' : 'error')
      if (result.reason !== 'guest') {
        setSaveError(result.message ? t(result.message) : t('Gagal menyimpan progres. Coba lagi.'))
        play('error')
      }
      completionGuardRef.current = false
      return
    }

    setSaveState('saved')
    completionGuardRef.current = false

    try {
      const unlocked = await checkAndUnlockAchievements({
        treesPlanted: snapshot.trees,
        pollutionLevel: snapshot.pollution,
        missionsCompleted: result.progress.completedLevels.length,
        researchPoints: result.progress.researchPoints,
      })
      if (unlocked.length > 0) {
        setNewAchievements(unlocked)
        play('achievement')
      }
    } catch (error) {
      // Mission progress is already saved; achievement errors are non-fatal.
      console.error('Failed to evaluate achievements', error)
    }
  }, [play, t])

  const checkMissionComplete = useCallback(async (snapshot: EnvironmentStatus, progressPct: number) => {
    if (progressPct < 100 || missionComplete || completionGuardRef.current) return

    completionGuardRef.current = true
    setMissionComplete(true)
    play('missionComplete')
    await persistMission(snapshot)
  }, [missionComplete, persistMission, play])

  const retrySave = useCallback(() => {
    if (completionGuardRef.current) return
    completionGuardRef.current = true
    void persistMission(status)
  }, [persistMission, status])

  const registerMapAction = useCallback((trigger: MapActionTrigger) => {
    mapActionRef.current = trigger
  }, [])

  const handleHotspotClick = useCallback((hotspot: MapHotspot) => {
    play('tile')
    setSelectedHotspotId(hotspot.id)
    setShowWarnings(false)
    pushLog(
      hotspot.level === 'critical' ? 'alert' : 'info',
      t('{label}: {status}', {
        label: t(hotspot.label),
        status: t(hotspotLevelLabel(hotspot.level)),
      })
    )
  }, [play, pushLog, t])

  const handleAction = useCallback((definition: ActionDefinition) => {
    if (missionComplete || missionFailed) return

    const label = t(definition.label)

    if (!isActionUseful(definition.action, mission.objectives, status)) {
      play('error')
      pushLog(
        'info',
        t('Aksi {label} tidak lagi diperlukan untuk objektif.', { label })
      )
      return
    }

    const cost = ACTION_COSTS[definition.action]
    if (!canAfford(cost, status)) {
      play('error')
      pushLog(
        'alert',
        t('Sumber daya tidak cukup untuk {label} ({cost}).', {
          label,
          cost: formatCost(cost),
        })
      )
      return
    }

    const result = applyAction(
      status,
      definition.action,
      label,
      treeTarget,
      droneTarget,
      language
    )
    attempt.record(definition.action)
    mapActionRef.current?.(definition.action)
    setStatus(result.status)
    if (definition.action === 'build_filter') setFilterUses((uses) => uses + 1)
    play(ACTION_SOUNDS[definition.action])
    pushLog(result.type, result.message)
    const cause = ACTION_CAUSES[definition.action]
    setLastEffect(cause ? { cause, changes: describeChanges(status, result.status) } : null)

    const newlyCompleted = mission.objectives.filter(
      (objective) =>
        !isObjectiveComplete(objective, status)
        && isObjectiveComplete(objective, result.status)
    )

    if (newlyCompleted.length > 0) {
      showActionFeedback(
        '✅',
        t('Objektif tercapai!'),
        newlyCompleted.map((objective) => objective.label).join(' · ')
      )
    } else {
      const costLabel = formatCost(cost)
      showActionFeedback(
        definition.emoji,
        label,
        costLabel === '—' ? undefined : costLabel
      )
    }

    // Status only changes through this handler, so evaluate completion here
    // instead of triggering a cascading state update from an effect.
    const nextProgress = missionProgressPercent(mission.objectives, result.status)

    if (nextProgress >= 100) {
      finishedAttemptRef.current ??= attempt.close()
    } else if (
      !ACTIONS.some(
        ({ action }) =>
          canAdvanceObjective(action, mission.objectives, result.status)
          && canAfford(ACTION_COSTS[action], result.status)
      )
    ) {
      const record = attempt.close()
      if (record) void recordIncompleteAttempt(record, 'failed')
    }

    void checkMissionComplete(result.status, nextProgress)
  }, [attempt, status, treeTarget, droneTarget, pushLog, checkMissionComplete, mission.objectives, missionComplete, missionFailed, play, language, t, showActionFeedback])

  const handleHotspotAction = () => {
    if (!selectedHotspotAction) return
    handleAction(selectedHotspotAction)
  }

  const barColor = (val: number, inv = false) => {
    const v = inv ? 100 - val : val
    return v > 60 ? '#22c55e' : v > 30 ? '#eab308' : '#ef4444'
  }

  const saveMessage: Record<SaveState, string> = {
    idle: '',
    saving: t('⏳ Menyimpan...'),
    saved: t('✓ Progres tersimpan!'),
    guest: t('⚠ Masuk untuk menyimpan progres'),
    error: t('⚠ Gagal menyimpan progres'),
  }

  return (
    <>
      <div id="gameplay-root" className="flex flex-col" style={{ background: 'var(--background)', color: 'var(--foreground)', width: '100%', height: '100dvh', overflow: 'hidden' }}>
        <AchievementToast achievements={newAchievements} />

        <GameGuide
          open={showGuide}
          onClose={closeGuide}
          mission={mission}
          difficulty={difficulty}
          actions={visibleActions}
        />

        {/* Exit confirmation */}
        {showExitConfirm && (
          <div
            data-testid="exit-game-dialog"
            className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            style={{ background: 'var(--overlay-backdrop)', backdropFilter: 'blur(8px)' }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setShowExitConfirm(false)
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="exit-game-title"
              aria-describedby="exit-game-description"
              className="eco-card p-5 max-w-sm w-full"
              style={{ borderColor: 'var(--accent-red)' }}
            >
              <div className="text-3xl text-center mb-2">🚪</div>
              <h2 id="exit-game-title" className="text-lg font-bold text-foreground text-center mb-1">
                {isNativeApp ? t('Keluar dari Aplikasi?') : t('Keluar dari Simulasi?')}
              </h2>
              <p id="exit-game-description" className="text-xs text-[var(--text-muted)] text-center leading-relaxed mb-4">
                {isNativeApp
                  ? t('Aplikasi akan ditutup. Progres misi yang belum selesai tidak akan disimpan.')
                  : t('Progres misi yang belum selesai tidak akan disimpan.')}
              </p>
              <div className="flex flex-col gap-2">
                <button
                  autoFocus
                  type="button"
                  onClick={() => {
                    play('click')
                    setShowExitConfirm(false)
                  }}
                  className="eco-btn-primary w-full py-2 text-sm"
                >
                  {t('Lanjut Bermain')}
                </button>
                <Link
                  href={`/briefing/${regionId}/${level}?difficulty=${difficulty}`}
                  className="eco-btn-secondary block w-full py-2 text-sm text-center"
                  onClick={() => {
                    play('click')
                    setShowExitConfirm(false)
                  }}
                >
                  {t('Kembali ke Pengantar')}
                </Link>
                <button
                  type="button"
                  onClick={() => { void exitApplication() }}
                  className="block w-full py-2 text-sm text-center rounded-[10px] border transition-colors"
                  style={{ borderColor: 'var(--accent-red)', color: 'var(--accent-red)' }}
                >
                  {isNativeApp ? t('Keluar Aplikasi') : t('Keluar ke Menu')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mission Complete */}
        {missionComplete && (
          <div data-testid="mission-complete" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'var(--overlay-backdrop)', backdropFilter: 'blur(8px)' }}>
            <div className="eco-card max-h-full w-full max-w-xs overflow-y-auto p-6 text-center" style={{ borderColor: 'var(--accent-green)', boxShadow: 'var(--glow-green)' }}>
              <div className="text-4xl mb-3">🎉</div>
              <h2 className="text-xl font-bold text-[var(--accent-green)] mb-1">{t('Misi Selesai!')}</h2>
              <p className="text-xs text-[var(--text-muted)] mb-2">{saveMessage[saveState]}</p>
              {saveState === 'error' && (
                <p data-testid="save-error" role="alert" className="text-xs leading-relaxed text-[var(--accent-red)] mb-4">
                  {saveError || t('Gagal menyimpan progres. Coba lagi atau reset misi.')}
                </p>
              )}
              <div className="eco-card p-3 mb-4 space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">{t('Poin Riset')}</span><span className="text-[var(--accent-amber)] font-bold">+{mission.researchPoints} ⭐</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">{t('Kesulitan')}</span><span className="font-semibold" style={{ color: difficultyMeta.accent }}>{t(difficultyMeta.label)}</span></div>
                {MISSIONS.some((m) => m.regionId === regionId && m.level === level + 1) && (
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">{t('Level berikutnya')}</span><span className="text-[var(--accent-teal)]">{t('Level {level} 🔓', { level: level + 1 })}</span></div>
                )}
              </div>
              {saveState === 'error' ? (
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={retrySave} className="eco-btn-primary w-full py-2 text-xs">
                    {t('🔄 Coba Simpan Lagi')}
                  </button>
                  <button type="button" onClick={resetMission} className="eco-btn-secondary w-full py-2 text-xs">
                    {t('Reset Misi')}
                  </button>
                  <Link href={`/mission/${regionId}`} className="eco-btn-secondary block w-full py-2 text-xs text-center" onClick={() => play('click')}>
                    {t('Kembali')}
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                {findLesson(regionId, level) && (
                  <Link href={`/learn/${regionId}/${level}`} className="eco-btn-primary block w-full py-2 text-xs text-center" onClick={() => play('click')}>
                    {t('📝 Kuis dan refleksi')}
                  </Link>
                )}
                <div className="flex gap-2">
                  <Link href={`/mission/${regionId}`} className="flex-1"><button className="eco-btn-secondary w-full py-2 text-xs" onClick={() => play('click')}>{t('Lanjut →')}</button></Link>
                  <Link href="/" className="flex-1"><button className="eco-btn-secondary w-full py-2 text-xs" onClick={() => play('click')}>{t('Menu')}</button></Link>
                </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mission Failed */}
        {missionFailed && (
          <div data-testid="mission-failed" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'var(--overlay-backdrop)', backdropFilter: 'blur(8px)' }}>
            <div className="eco-card max-h-full w-full max-w-xs overflow-y-auto p-6 text-center" style={{ borderColor: 'var(--accent-red)' }}>
              <div className="text-4xl mb-3">💸</div>
              <h2 className="text-xl font-bold text-[var(--accent-red)] mb-1">{t('Misi Gagal')}</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed mb-3">
                {t('Sumber daya habis sebelum semua objektif tercapai. Reset misi untuk memulihkan sumber daya dan mencoba lagi.')}
              </p>
              <div data-testid="failure-reason" className="eco-card mb-4 space-y-1.5 p-3 text-left text-xs">
                <p className="font-semibold text-foreground">
                  {t('Kredit tersisa {credits}. Yang belum tercapai:', { credits: status.credits })}
                </p>
                <ul className="list-disc pl-4 text-[var(--text-secondary)]">
                  {objResults.filter((obj) => !obj.done).map((obj) => (
                    <li key={`${obj.metric}-${obj.target}`}>{obj.label} ({obj.progress})</li>
                  ))}
                </ul>
                <p className="text-[var(--accent-amber)]">
                  {filterUses > 1
                    ? t('Filter mahal dan tidak mengurangi polusi. Angkat sampahnya lebih dulu.')
                    : t('Coba lagi dan ikuti petunjuk langkah berikutnya.')}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button type="button" onClick={resetMission} className="eco-btn-primary w-full py-2.5 text-sm">
                  {t('🔄 Reset Misi')}
                </button>
                <Link
                  href={`/briefing/${regionId}/${level}?difficulty=${difficulty}`}
                  className="eco-btn-secondary block w-full py-2.5 text-sm text-center"
                  onClick={() => play('click')}
                >
                  {t('Kembali ke Pengantar')}
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Top bar */}
        <div className="flex flex-shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b px-3 py-2 landscape:flex-nowrap" style={{ borderColor: 'var(--border-card)', background: 'var(--bg-card)' }}>
          <div className="flex min-w-0 basis-full items-center gap-2 md:flex-1 md:basis-auto landscape:max-w-[40%] landscape:flex-none landscape:basis-auto">
            <span className="text-base">🌿</span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-foreground">{mission.title}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">
                {mission.location} · Lv.{level} ·{' '}
                <span style={{ color: difficultyMeta.accent }}>{t(difficultyMeta.label)}</span>
              </p>
            </div>
          </div>
          {/* Progress bar */}
          <div className="flex min-w-[72px] flex-1 items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full" style={{ background: 'var(--track-bg)' }}>
              <div className="h-1.5 rounded-full transition-all" style={{ width: `${progress}%`, background: 'linear-gradient(90deg,#16a34a,#2dd4bf)', boxShadow: '0 0 6px rgba(45,212,191,0.5)' }} />
            </div>
            <span data-testid="mission-progress" className="whitespace-nowrap text-xs font-bold text-[var(--accent-amber)]">{progress}%</span>
          </div>
          <div className="flex flex-shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="open-guide"
              onClick={() => {
                play('click')
                setShowGuide(true)
              }}
              className="flex h-11 min-w-11 flex-col items-center justify-center rounded-lg border md:h-10 md:flex-row md:gap-1 border-[var(--border-card)] bg-[var(--surface-muted)] px-1.5 text-[11px] md:text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)] active:scale-95"
              title={t('Buka panduan')}
              aria-label={t('Buka panduan')}
            >
              <span aria-hidden="true">❔</span>
              <span>{t('Panduan')}</span>
            </button>
            <SoundToggle floating={false} />
            <Link
              href={`/briefing/${regionId}/${level}?difficulty=${difficulty}`}
              className="flex h-11 min-w-11 flex-col items-center justify-center rounded-lg border md:h-10 md:flex-row md:gap-1 border-[var(--border-card)] bg-[var(--surface-muted)] px-1.5 text-[11px] md:text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-green)] hover:text-[var(--accent-green)]"
              title={t('Kembali ke Pengantar')}
              aria-label={t('Kembali ke Pengantar')}
              onClick={() => play('click')}
            >
              <span aria-hidden="true">📋</span>
              <span>{t('Pengantar')}</span>
            </Link>
            <button
              type="button"
              data-testid="exit-game"
              onClick={() => {
                play('click')
                setShowExitConfirm(true)
              }}
              className="flex h-11 min-w-11 flex-col items-center justify-center rounded-lg px-1.5 text-[11px] font-bold md:h-10 md:flex-row md:gap-1.5 md:px-2.5 md:text-xs cursor-pointer transition-all hover:brightness-110 active:scale-95"
              style={{
                background: 'rgba(248, 113, 113, 0.2)',
                border: '1px solid rgba(248, 113, 113, 0.65)',
                color: '#fca5a5',
                boxShadow: '0 0 10px rgba(248, 113, 113, 0.15)',
              }}
              title={t('Keluar dari simulasi')}
              aria-label={t('Keluar dari simulasi')}
            >
              <span aria-hidden="true">🚪</span>
              <span>{t('Keluar main')}</span>
            </button>
          </div>
        </div>

        <GuestProgressBanner variant="bar" />

        {/* Main area: status above the map in portrait, beside it in landscape */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden landscape:flex-row">

          {/* Status panel */}
          <div data-testid="status-panel" className="max-h-[42%] flex-shrink-0 overflow-y-auto border-b landscape:max-h-none landscape:w-[clamp(180px,28%,260px)] landscape:border-b-0 landscape:border-r" style={{ borderColor: 'var(--border-card)', background: 'var(--bg-card)' }}>
            <div className="space-y-1.5 p-2 landscape:space-y-2.5 landscape:p-2.5">
              {/* Env bars — two compact columns keep objectives visible on short screens */}
              <div>
                <p className="sr-only landscape:not-sr-only mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">{t('Lingkungan')}</p>
                <div className="grid grid-cols-4 gap-x-2 gap-y-1.5 landscape:grid-cols-2">
                  {[
                    { key: 'pollution',     label: t('Polusi'), val: status.pollution,     inv: true,  emoji: '☁️' },
                    { key: 'biodiversity',  label: t('Bio'),    val: status.biodiversity,  inv: false, emoji: '🦋' },
                    { key: 'waterQuality',  label: t('Air'),    val: status.waterQuality,  inv: false, emoji: '💧' },
                    { key: 'fishPopulation',label: t('Ikan'),   val: status.fishPopulation,inv: false, emoji: '🐟' },
                  ].map(({ key, label, val, inv, emoji }) => (
                    <div key={key} title={`${label}: ${val}%`}>
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="truncate text-[11px] text-[var(--text-muted)]">{emoji} {label}</span>
                        <span data-testid={`env-${key}`} className="text-[11px] font-semibold text-foreground">{val}%</span>
                      </div>
                      <div className="mt-0.5 h-1 rounded-full" style={{ background: 'var(--track-bg)' }}>
                        <div className="h-1 rounded-full transition-all" style={{ width: `${val}%`, background: barColor(val, inv) }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Resources */}
              <div>
                <p className="sr-only landscape:not-sr-only mb-1 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">{t('Sumber Daya')}</p>
                <div className="grid grid-cols-4 gap-x-2 gap-y-1 landscape:grid-cols-2">
                  {[
                    { key: 'trees',   icon: '🌳', label: `${status.trees}/${treeTarget}` },
                    { key: 'energy',  icon: '⚡', label: `${status.energy}` },
                    { key: 'credits', icon: '💰', label: `${status.credits}` },
                    { key: 'drones',  icon: '🚁', label: `${status.drones}/${droneTarget}` },
                  ].map(({ key, icon, label }) => (
                    <div key={key} className="flex items-center gap-1 text-xs">
                      <span aria-hidden="true">{icon}</span>
                      <span data-testid={`resource-${key}`} className="font-semibold text-foreground">{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Objectives real-time */}
              <div>
                <p className="sr-only landscape:not-sr-only mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">{t('Objektif')}</p>
                <div className="space-y-1 landscape:space-y-2">
                  {objResults.map((obj) => (
                    <div key={`${obj.metric}-${obj.target}`} data-testid="objective">
                      <div className="flex landscape:mb-0.5 items-start gap-1">
                        <span className="mt-0.5 flex-shrink-0 text-xs">{obj.done ? '✅' : '⬜'}</span>
                        <p className="text-xs leading-tight" style={{ color: obj.done ? 'var(--accent-green)' : 'var(--text-secondary)' }}>
                          {obj.label}
                        </p>
                      </div>
                      <p className="pl-4 text-[11px]" style={{ color: obj.done ? 'var(--border-glow)' : 'var(--text-muted)' }}>
                        {obj.progress}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Event log */}
              <div className="gameplay-log">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">{t('Log')}</p>
                <div className="space-y-1">
                  {logs.slice(0, 3).map((log) => (
                    <p key={log.id} className="text-[11px] leading-tight" style={{ color: log.type === 'alert' ? 'var(--accent-red)' : log.type === 'success' ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                      {log.type === 'alert' ? '⚠' : log.type === 'success' ? '✓' : '›'} {log.message}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Center: isometric map + action bar */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <IsometricMap
                pollution={status.pollution}
                biodiversity={status.biodiversity}
                waterQuality={status.waterQuality}
                trees={status.trees}
                hotspots={hotspots}
                selectedHotspotId={selectedHotspotId}
                onAction={registerMapAction}
                onHotspotClick={handleHotspotClick}
                onTileClick={(type) => {
                  play('tile')
                  setSelectedHotspotId(null)
                  const msgs: Record<string, string> = {
                    water:    t('Sungai'),
                    grass:    t('Area hijau — cocok untuk pohon'),
                    tree:     t('Pohon teridentifikasi'),
                    polluted: t('Area tercemar — perlu dibersihkan!'),
                    dirt:     t('Tanah kosong'),
                  }
                  pushLog(
                    type === 'polluted' ? 'alert' : 'info',
                    msgs[type] ?? t('Tile {type}', { type })
                  )
                }}
              />

              {/* Warning summary and problem-area list */}
              <div className="absolute left-2 top-2 z-20 flex max-w-[240px] flex-col items-start gap-1.5">
                <button
                  type="button"
                  data-testid="warning-toggle"
                  aria-expanded={showWarnings}
                  aria-controls="warning-panel"
                  onClick={() => {
                    play('click')
                    setShowWarnings((open) => !open)
                  }}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-lg transition-all active:scale-95"
                  style={{
                    background: 'rgba(10, 34, 26, 0.9)',
                    borderColor: criticalHotspots > 0 ? 'var(--accent-red)' : 'var(--accent-amber)',
                    color: criticalHotspots > 0 ? '#fca5a5' : 'var(--accent-amber)',
                    boxShadow: criticalHotspots > 0 ? '0 0 12px rgba(248, 113, 113, 0.25)' : undefined,
                  }}
                  title={t('Peringatan lingkungan')}
                >
                  <span aria-hidden="true">⚠</span>
                  <span>
                    {hotspots.length === 0
                      ? t('✓ Semua masalah teratasi')
                      : t('{count} titik masalah', { count: hotspots.length })}
                    {criticalHotspots > 0 && ` · ${criticalHotspots} ${t('kritis')}`}
                  </span>
                  <span aria-hidden="true" className={showWarnings ? 'rotate-180' : ''}>
                    ⌃
                  </span>
                </button>

                {showWarnings && (
                  <div
                    id="warning-panel"
                    data-testid="warning-panel"
                    role="region"
                    aria-label={t('Peringatan lingkungan')}
                    className="modal-pop max-h-[min(42vh,260px)] w-[220px] overflow-y-auto rounded-xl border p-1.5 shadow-xl"
                    style={{
                      background: 'rgba(8, 24, 18, 0.97)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <p className="px-1.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                      {t('Peringatan lingkungan')}
                    </p>
                    {hotspots.map((hotspot) => (
                      <button
                        key={hotspot.id}
                        type="button"
                        data-testid={`hotspot-item-${hotspot.id}`}
                        onClick={() => handleHotspotClick(hotspot)}
                        className="flex w-full items-start gap-1.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[var(--surface-selected)]"
                      >
                        <span aria-hidden="true" className="text-[12px] leading-tight">
                          {hotspot.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-foreground">
                            {t(hotspot.label)}
                          </span>
                          <span
                            className="block text-[11px]"
                            style={{ color: hotspotLevelColor(hotspot.level) }}
                          >
                            {t(hotspotLevelLabel(hotspot.level))} · {hotspot.severity}%
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected problem-area details */}
              {selectedHotspot && (
                <div
                  data-testid="hotspot-info"
                  role="region"
                  aria-label={t(selectedHotspot.label)}
                  className="modal-pop absolute bottom-2 left-2 z-30 max-h-[calc(100%-1rem)] w-[min(300px,calc(100%-1rem))] overflow-y-auto rounded-xl border p-2.5 shadow-xl"
                  style={{
                    background: 'rgba(8, 24, 18, 0.97)',
                    borderColor: hotspotLevelColor(selectedHotspot.level),
                    boxShadow: `0 8px 24px rgba(0,0,0,0.45), 0 0 12px ${hotspotLevelColor(selectedHotspot.level)}33`,
                  }}
                >
                  <div className="flex items-start gap-2">
                    <span aria-hidden="true" className="text-lg leading-none">
                      {selectedHotspot.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-foreground">
                        {t(selectedHotspot.label)}
                      </p>
                      <p
                        className="text-[11px] font-semibold uppercase tracking-wide"
                        style={{ color: hotspotLevelColor(selectedHotspot.level) }}
                      >
                        {t(hotspotLevelLabel(selectedHotspot.level))}
                        {selectedHotspot.metric
                          ? ` · ${t(METRIC_LABELS[selectedHotspot.metric])} ${selectedHotspot.metricValue}%`
                          : ` · ${t('Risiko')} ${selectedHotspot.severity}%`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        play('click')
                        setSelectedHotspotId(null)
                      }}
                      aria-label={t('Tutup informasi')}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--surface-muted)] text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
                    >
                      ✕
                    </button>
                  </div>

                  <p className="mt-1.5 text-xs leading-snug text-[var(--text-secondary)]">
                    {t(selectedHotspot.description)}
                  </p>

                  {selectedHotspotAction && (
                    <button
                      type="button"
                      data-testid="hotspot-action"
                      onClick={handleHotspotAction}
                      disabled={!hotspotActionReady}
                      title={
                        !hotspotActionReady
                          ? t('Aksi ini belum bisa dilakukan sekarang.')
                          : undefined
                      }
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#062016] transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      style={{ background: hotspotLevelColor(selectedHotspot.level) }}
                    >
                      <span aria-hidden="true">{selectedHotspotAction.emoji}</span>
                      {t('Lakukan: {action}', { action: t(selectedHotspotAction.label) })}
                      <span className="opacity-70">{formatCost(ACTION_COSTS[selectedHotspotAction.action])}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Action feedback pill */}
              <div
                className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center px-2"
                aria-live="polite"
              >
                {actionFeedback && (
                  <div
                    key={actionFeedback.id}
                    data-testid="action-feedback"
                    className="feedback-pop flex max-w-[92%] items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-lg"
                    style={{
                      background: 'rgba(10, 34, 26, 0.92)',
                      borderColor: 'var(--accent-teal)',
                      color: 'var(--foreground)',
                      boxShadow: 'var(--glow-teal)',
                    }}
                  >
                    <span aria-hidden="true">{actionFeedback.emoji}</span>
                    <span className="truncate">{actionFeedback.label}</span>
                    {actionFeedback.detail && (
                      <span className="truncate text-xs font-normal text-[var(--accent-amber)]">
                        {actionFeedback.detail}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* What the last action changed, and why */}
              {lastEffect && !selectedHotspot && !missionComplete && !missionFailed && (
                <div className="pointer-events-none absolute inset-x-0 bottom-1.5 z-10 flex justify-center px-2">
                  <div
                    data-testid="action-effect"
                    className="max-w-md rounded-xl border border-[var(--border-card)] bg-[rgba(10,34,26,0.9)] px-3 py-1.5 text-center leading-snug"
                  >
                    {lastEffect.changes.length > 0 && (
                      <p className="text-xs font-semibold text-[#e8f5e9]">
                        {lastEffect.changes
                          .map(({ metric, from, to }) => {
                            const unit = metric === 'trees' || metric === 'drones' ? '' : '%'
                            return `${t(METRIC_NAMES[metric])} ${from}${unit} → ${to}${unit}`
                          })
                          .join(' · ')}
                      </p>
                    )}
                    <p className="text-xs text-[#b7e4c7]">{t(lastEffect.cause)}</p>
                  </div>
                </div>
              )}
            </div>

            {step && (
              <p
                data-testid="next-step"
                aria-live="polite"
                className="flex-shrink-0 border-t px-2 py-1 text-center text-xs font-semibold text-foreground"
                style={{ borderColor: 'var(--accent-teal)', background: 'var(--surface-selected)' }}
              >
                {t('👉 Langkah berikutnya: tekan {action}', { action: t(step.label) })}
              </p>
            )}

            {/* Action bar — every action stays visible without scrolling */}
            <div
              className="grid flex-shrink-0 gap-1 border-t p-1.5 landscape:flex landscape:overflow-x-auto"
              style={{
                borderColor: 'var(--border-card)',
                background: 'var(--bg-card)',
                gridTemplateColumns: `repeat(${visibleActions.length}, minmax(0, 1fr))`,
              }}
              role="group"
              aria-label={t('Aksi')}
            >
              {visibleActions.map((definition) => {
                const cost = ACTION_COSTS[definition.action]
                const affordable = canAfford(cost, status)
                const useful = isActionUseful(definition.action, mission.objectives, status)
                const enabled = affordable && useful && !missionComplete && !missionFailed

                return (
                  <button
                    key={definition.action}
                    data-testid={`action-${definition.action}`}
                    onClick={() => handleAction(definition)}
                    disabled={!enabled}
                    title={
                      missionComplete || missionFailed
                        ? t('Misi sudah berakhir')
                        : !useful
                          ? t('Target aksi ini sudah tercapai')
                          : !affordable
                            ? t('Sumber daya tidak cukup')
                            : undefined
                    }
                    className="action-btn flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-1 py-1 text-center transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      background: 'var(--surface-muted)',
                      border: definition.action === stepAction
                        ? '2px solid var(--accent-teal)'
                        : '1px solid var(--border-card)',
                      minHeight: '54px',
                    }}
                    onMouseEnter={(e) => {
                      if (!enabled) return
                      e.currentTarget.style.borderColor = 'var(--border-glow)'
                      e.currentTarget.style.background = 'var(--surface-selected)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor =
                        definition.action === stepAction ? 'var(--accent-teal)' : 'var(--border-card)'
                      e.currentTarget.style.background = 'var(--surface-muted)'
                    }}
                  >
                    <span className="text-base leading-none">{definition.emoji}</span>
                    <span className="mt-0.5 text-[11px] font-semibold leading-tight text-foreground">
                      {t(definition.label)}
                    </span>
                    <span className="text-[11px]" style={{ color: affordable ? 'var(--text-muted)' : 'var(--accent-red)' }}>
                      {formatCost(cost)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
