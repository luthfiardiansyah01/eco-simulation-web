'use client'

import { useEffect, useRef, useState } from 'react'
import { checkAndUnlockAchievements } from '@/lib/supabase/achievements'
import {
  recordRoundsAttempt,
  submitRoundsWin,
  type RoundsAttempt,
  type RoundsGame,
} from '@/lib/supabase/progress'
import type { Achievement } from '@/types'

export type SaveState = 'saving' | 'saved' | 'guest' | 'error'

export const SAVE_MESSAGES: Record<SaveState, string> = {
  saving: '⏳ Menyimpan...',
  saved: '✓ Progres tersimpan!',
  guest: '⚠ Masuk untuk menyimpan progres',
  error: '⚠ Gagal menyimpan progres',
}

/**
 * Saving for the games played in rounds: a win, a loss, and leaving half-way.
 * `unfinished` returns the attempt as it stands, or null when there is nothing
 * to record.
 */
export function useRoundsSave(game: RoundsGame, unfinished: () => RoundsAttempt | null) {
  const [save, setSave] = useState<{ state: SaveState; message?: string } | null>(null)
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const unfinishedRef = useRef(unfinished)

  useEffect(() => {
    unfinishedRef.current = unfinished
  })

  // Leaving mid-game is part of the learning history too.
  useEffect(
    () => () => {
      const attempt = unfinishedRef.current()
      if (attempt) void recordRoundsAttempt(game, attempt, 'abandoned')
    },
    [game]
  )

  useEffect(() => {
    if (achievements.length === 0) return
    const timer = window.setTimeout(() => setAchievements([]), 4000)
    return () => window.clearTimeout(timer)
  }, [achievements])

  /** Returns true once the server has accepted the win. */
  const saveWin = async (
    attempt: RoundsAttempt,
    stats: { treesPlanted: number; pollutionLevel: number }
  ): Promise<boolean> => {
    setSave({ state: 'saving' })

    try {
      const result = await submitRoundsWin(game, attempt)
      if (!result.ok) {
        setSave({ state: result.reason === 'guest' ? 'guest' : 'error', message: result.message })
        return false
      }
      setSave({ state: 'saved' })
      try {
        setAchievements(
          await checkAndUnlockAchievements({
            ...stats,
            missionsCompleted: result.progress.completedLevels.length,
            researchPoints: result.progress.researchPoints,
          })
        )
      } catch (error) {
        // The win is already saved; achievement errors are not fatal.
        console.error('Failed to evaluate achievements', error)
      }
      return true
    } catch (error) {
      console.error('Failed to save the game', error)
      setSave({ state: 'error' })
      return false
    }
  }

  return {
    save,
    achievements,
    saveWin,
    recordLoss: (attempt: RoundsAttempt) => void recordRoundsAttempt(game, attempt, 'failed'),
    reset: () => {
      setSave(null)
      setAchievements([])
    },
  }
}
