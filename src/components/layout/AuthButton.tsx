'use client'

import { useEffect, useState } from 'react'
import SoundLink from '@/components/audio/SoundLink'
import { createClient } from '@/lib/supabase/client'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { User } from '@supabase/supabase-js'

export default function AuthButton() {
  const { play } = useSound()
  const { t } = useI18n()
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<{ id: string; username: string; role: string } | null>(null)
  const userId = user?.id

  // The pseudonym, not the email, is what a shared screen should show.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    async function load() {
      const { data } = await createClient()
        .from('profiles')
        .select('username, role')
        .eq('id', userId)
        .maybeSingle()
      if (!cancelled && data) setProfile({ id: userId!, username: data.username, role: data.role })
    }
    void load().catch(() => {})
    return () => { cancelled = true }
  }, [userId])
  const own = profile && profile.id === userId ? profile : null

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  async function handleSignOut() {
    play('click')
    const supabase = createClient()
    await supabase.auth.signOut()
    setUser(null)
  }

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <SoundLink href="/profile" className="flex items-center gap-1.5 badge badge-green hover:opacity-80 transition-opacity">
          <span>🌿</span>
          <span>{own?.username ?? t('Akun')}</span>
        </SoundLink>
        {own?.role === 'teacher' && (
          <SoundLink href="/teacher" className="badge badge-amber hover:opacity-80 transition-opacity">
            {t('Area guru')}
          </SoundLink>
        )}
        <button onClick={handleSignOut} className="badge badge-gray hover:badge-red transition-colors text-[10px]">
          {t('Keluar')}
        </button>
      </div>
    )
  }

  return (
    <SoundLink href="/login" className="badge badge-teal hover:opacity-80 transition-opacity">
      {t('Masuk')}
    </SoundLink>
  )
}
