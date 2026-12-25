'use client'

import { useEffect, useState } from 'react'
import { missionToContinue, type Continue } from '@/lib/gameplay/continue'
import { createClient } from '@/lib/supabase/client'
import { mapUserProgress, type UserProgressRow } from '@/lib/supabase/mappers'

/** Whether someone is signed in, and the mission they can carry on with. */
export function useHomeUser(): { signedIn: boolean; resume: Continue | null } {
  const [userId, setUserId] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ userId: string; resume: Continue | null } | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth
      .getUser()
      .then(({ data }) => setUserId(data.user?.id ?? null))
      .catch(() => {})
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => setUserId(session?.user.id ?? null))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    async function load(id: string) {
      // Filtered by user: a teacher may also read their students' rows.
      const { data } = await createClient().from('user_progress').select('*').eq('user_id', id)
      const rows = (data ?? []) as UserProgressRow[]
      if (!cancelled) {
        setSaved({ userId: id, resume: missionToContinue(rows.map(mapUserProgress)) })
      }
    }
    // Without progress the player simply sees the start button.
    void load(userId).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId])

  return {
    signedIn: userId !== null,
    resume: saved && saved.userId === userId ? saved.resume : null,
  }
}
