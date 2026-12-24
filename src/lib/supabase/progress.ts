import { createClient } from './client'
import { mapUserProgress, type UserProgressRow } from './mappers'
import type { Difficulty } from '@/lib/gameplay/difficulty'
import type { AttemptRecord } from '@/lib/gameplay/session'
import type { UserProgress } from '@/types'

export type MissionResultStats = {
  pollutionFinal: number
  biodiversityFinal: number
  waterQualityFinal: number
  fishPopulationFinal: number
  treesPlanted: number
  dronesDeployed: number
}

export type CompleteMissionResult =
  | { ok: true; progress: UserProgress }
  | {
      ok: false
      reason: 'guest' | 'rate_limited' | 'invalid_progress' | 'error'
      message?: string
    }

const INVALID_PROGRESS: CompleteMissionResult = {
  ok: false,
  reason: 'invalid_progress',
  message: 'Progres misi tidak valid. Reset misi lalu selesaikan semua objektif sebelum menyimpan.',
}

function failure(error: { code?: string; message?: string }): CompleteMissionResult {
  const message = error.message ?? ''

  if (error.code === 'P0001' && /rate limit/i.test(message)) {
    return {
      ok: false,
      reason: 'rate_limited',
      message: 'Batas penyelesaian misi tercapai. Tunggu sebentar sebelum menyelesaikan misi berikutnya.',
    }
  }

  if (error.code === 'P0001' && /objective|not met/i.test(message)) {
    return INVALID_PROGRESS
  }

  const friendlyMessage = error.code === 'PGRST202'
    ? 'Fungsi complete_mission belum tersedia. Jalankan migrasi Supabase.'
    : message
  return { ok: false, reason: 'error', message: friendlyMessage }
}

function attemptArgs(attempt: AttemptRecord, reason: 'completed' | 'failed' | 'abandoned') {
  return {
    p_attempt_id: attempt.id,
    p_region_id: attempt.regionId,
    p_level: attempt.level,
    p_difficulty: attempt.difficulty,
    p_actions: attempt.actions,
    p_duration_seconds: attempt.durationSeconds,
    p_reason: reason,
  }
}

/**
 * Saves a finished mission. The server replays the actions and decides whether
 * the objectives are met. `stats` is only used while the database has not been
 * migrated yet; remove that fallback once it has.
 */
export async function submitCompletedAttempt(
  attempt: AttemptRecord,
  stats: MissionResultStats
): Promise<CompleteMissionResult> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, reason: 'guest' }

  const { data, error } = await supabase.rpc('submit_attempt', attemptArgs(attempt, 'completed'))

  if (error) {
    if (error.code === 'PGRST202') {
      return completeMission(attempt.regionId, attempt.level, stats)
    }
    console.error('submit_attempt failed', error)
    return failure(error)
  }

  const result = data as { outcome?: string; progress?: UserProgressRow | null } | null
  if (result?.outcome !== 'completed' || !result.progress) return INVALID_PROGRESS
  return { ok: true, progress: mapUserProgress(result.progress) }
}

/**
 * Records a failed or abandoned play-through. Best effort: history must never
 * get in the way of playing, and guests are not recorded.
 */
export async function recordIncompleteAttempt(
  attempt: AttemptRecord,
  reason: 'failed' | 'abandoned'
): Promise<void> {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase.rpc('submit_attempt', attemptArgs(attempt, reason))
    if (error) console.warn('Attempt was not recorded', error.message)
  } catch (error) {
    console.warn('Attempt was not recorded', error)
  }
}

/**
 * Persists a completed mission atomically:
 * - records/updates the mission result,
 * - merges the completed level into the player's region progress,
 * - accumulates research points (never resets them),
 * - only awards points the first time a level is completed.
 *
 * The server validates the submitted objectives, derives the reward from its
 * mission catalog, and rate-limits first-time completions.
 */
export async function completeMission(
  regionId: string,
  level: number,
  stats: MissionResultStats
): Promise<CompleteMissionResult> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, reason: 'guest' }

  const { data, error } = await supabase.rpc('complete_mission', {
    p_region_id: regionId,
    p_level: level,
    p_pollution: stats.pollutionFinal,
    p_biodiversity: stats.biodiversityFinal,
    p_water_quality: stats.waterQualityFinal,
    p_fish_population: stats.fishPopulationFinal,
    p_trees: stats.treesPlanted,
    p_drones: stats.dronesDeployed,
  })

  if (error) {
    console.error('complete_mission failed', error)
    return failure(error)
  }

  const row = (Array.isArray(data) ? data[0] : data) as UserProgressRow | null
  if (!row) {
    return { ok: false, reason: 'error', message: 'Progres tidak dikembalikan oleh server.' }
  }

  return { ok: true, progress: mapUserProgress(row) }
}

/** The database function each game played in rounds is saved with. */
export type RoundsGame = 'submit_stage_b' | 'submit_stage_l2'

export type RoundsAttempt = {
  id: string
  difficulty: Difficulty
  actions: string[]
  durationSeconds: number
}

async function submitRounds(
  game: RoundsGame,
  attempt: RoundsAttempt,
  reason: 'completed' | 'failed' | 'abandoned'
) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  return supabase.rpc(game, {
    p_attempt_id: attempt.id,
    p_difficulty: attempt.difficulty,
    p_actions: attempt.actions,
    p_duration_seconds: attempt.durationSeconds,
    p_reason: reason,
  })
}

/** Saves a won game. The server replays it before believing it. */
export async function submitRoundsWin(
  game: RoundsGame,
  attempt: RoundsAttempt
): Promise<CompleteMissionResult> {
  const response = await submitRounds(game, attempt, 'completed')
  if (!response) return { ok: false, reason: 'guest' }

  const { data, error } = response
  if (error) {
    console.error(`${game} failed`, error)
    if (error.code === 'PGRST202') {
      return { ok: false, reason: 'error', message: 'Penyimpanan untuk permainan ini belum aktif di server.' }
    }
    if (/must be completed first/i.test(error.message)) {
      return { ok: false, reason: 'error', message: 'Selesaikan Level 1 dulu agar kemenangan ini tersimpan.' }
    }
    return failure(error)
  }

  const result = data as { outcome?: string; progress?: UserProgressRow | null } | null
  if (result?.outcome !== 'completed' || !result.progress) return INVALID_PROGRESS
  return { ok: true, progress: mapUserProgress(result.progress) }
}

/** Best effort, like recordIncompleteAttempt. */
export async function recordRoundsAttempt(
  game: RoundsGame,
  attempt: RoundsAttempt,
  reason: 'failed' | 'abandoned'
): Promise<void> {
  try {
    const response = await submitRounds(game, attempt, reason)
    if (response?.error) console.warn('Attempt was not recorded', response.error.message)
  } catch (error) {
    console.warn('Attempt was not recorded', error)
  }
}
