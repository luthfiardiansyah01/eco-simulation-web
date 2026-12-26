'use client'

import { useEffect, useState } from 'react'
import SoundLink from '@/components/audio/SoundLink'
import { Achievement, UserAchievement } from '@/types'
import { getAllAchievements, getUserAchievements } from '@/lib/supabase/achievements'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { localizeAchievement } from '@/lib/i18n-content'
import { useRollingNumber } from '@/components/game/use-rolling-number'
import { formatDate } from '@/lib/i18n'

export default function ProfilePage() {
  const { language, t } = useI18n()
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>([])
  const [username, setUsername] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        const [all, unlocked] = await Promise.all([getAllAchievements(), getUserAchievements()])
        if (cancelled) return
        // Loading errors come back as an empty list, and the catalog is never empty.
        if (all.length === 0) throw new Error('No achievements were returned')
        if (user) {
          const profile = await supabase.from('profiles').select('username').eq('id', user.id).maybeSingle()
          if (cancelled) return
          setUsername(profile.data?.username ?? t('Player'))
        }
        setAchievements(all)
        setUserAchievements(unlocked)
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load profile', err)
          setError(t('Gagal memuat achievement. Coba muat ulang halaman.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => { cancelled = true }
  }, [t])

  const unlockedIds = new Set(userAchievements.map((u) => u.achievementId))
  const unlockedCount = unlockedIds.size
  const pct = achievements.length > 0 ? Math.round((unlockedCount / achievements.length) * 100) : 0

  const shownCount = useRollingNumber(unlockedCount, 900)
  const shownPct = useRollingNumber(pct, 900)

  const rankInfo = pct >= 100 ? { label: 'Eco Master', emoji: '🌟', color: 'badge-amber' }
    : pct >= 75 ? { label: 'Conservationist', emoji: '🦋', color: 'badge-teal' }
    : pct >= 40 ? { label: 'Ranger', emoji: '🌿', color: 'badge-green' }
    : { label: 'Recruit', emoji: '🌱', color: 'badge-gray' }

  return (
    <main className="min-h-screen p-6 relative overflow-hidden">
      <div className="absolute top-[-60px] right-[-60px] w-72 h-72 rounded-full bg-[var(--decor-green)] blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-60px] left-[-60px] w-72 h-72 rounded-full bg-[var(--decor-teal)] blur-3xl pointer-events-none" />

      <div className="max-w-2xl mx-auto relative z-10">

        {/* Back */}
        <div className="mb-5">
          <SoundLink href="/" className="min-h-11 inline-flex items-center gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--accent-green)] transition-colors">
            {t('← Kembali ke Menu')}
          </SoundLink>
        </div>

        {/* Profile header */}
        <div className="eco-card p-5 mb-5 region-hero-green">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl flex-shrink-0" style={{ background: 'var(--surface-selected)', border: '2px solid var(--border-glow)' }}>
              🌿
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h1 className="text-lg font-bold text-foreground truncate">{username || t('Player')}</h1>
                <span className={`badge ${rankInfo.color}`}>{rankInfo.emoji} {rankInfo.label}</span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">{t('Eco Researcher · VRASS')}</p>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[
            { label: t('Pencapaian'), value: `${shownCount}/${achievements.length}`, emoji: '🏆', color: 'var(--accent-amber)' },
            { label: t('Penyelesaian'), value: `${shownPct}%`, emoji: '📊', color: 'var(--accent-teal)' },
            { label: t('Status'), value: t('Aktif'), emoji: '🌱', color: 'var(--accent-green)' },
          ].map(({ label, value, emoji, color }) => (
            <div key={label} className="eco-card p-3 text-center">
              <span className="text-xl">{emoji}</span>
              <p className="text-sm font-bold mt-1" style={{ color }}>{value}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
            </div>
          ))}
        </div>

        {/* Achievement progress bar */}
        <div className="eco-card p-4 mb-5">
          <div className="flex justify-between text-xs mb-2">
            <span className="text-[var(--text-muted)]">{t('Progres Pencapaian')}</span>
            <span className="text-[var(--accent-amber)] font-bold">{shownPct}%</span>
          </div>
          <div className="progress-bar-bg h-2">
            <div className="h-2 rounded-full" style={{ width: `${shownPct}%`, background: 'linear-gradient(90deg,#eab308,#f97316)' }} />
          </div>
        </div>

        {/* Achievement grid */}
        <h2 className="text-xs text-[var(--text-muted)] uppercase tracking-widest mb-3">{t('Daftar Pencapaian')}</h2>

        {error ? (
          <div className="eco-card p-4 text-xs" style={{ color: 'var(--accent-red)' }}>
            ⚠ {error}
          </div>
        ) : loading ? (
          <div className="eco-card p-8 text-center">
            <span className="text-2xl float">⏳</span>
            <p className="text-sm text-[var(--text-muted)] mt-2">{t('Memuat achievement...')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {achievements.map((achievement, index) => {
              const a = localizeAchievement(achievement, language)
              const unlocked = unlockedIds.has(a.id)
              const unlockedAt = userAchievements.find((u) => u.achievementId === a.id)?.unlockedAt
              return (
                <div
                  key={a.id}
                  className={`eco-card p-3 flex items-center gap-3 ${unlocked ? 'result-in border-yellow-700/60' : 'opacity-40'}`}
                  style={{ animationDelay: `${index * 0.12}s` }}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0 ${unlocked ? 'feedback-pop' : 'grayscale'}`}
                    style={{ animationDelay: `${index * 0.12 + 0.2}s`, background: unlocked ? 'rgba(234,179,8,0.15)' : 'var(--surface-muted)' }}>
                    {a.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-bold ${unlocked ? 'text-[var(--accent-amber)]' : 'text-[var(--text-muted)]'}`}>
                      {a.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{a.description}</p>
                    {unlocked && unlockedAt && (
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                        🗓 {formatDate(unlockedAt, language)}
                      </p>
                    )}
                  </div>
                  {unlocked
                    ? <span className="badge badge-amber text-[9px] flex-shrink-0">{t('✓ UNLOCK')}</span>
                    : <span className="badge badge-gray text-[9px] flex-shrink-0">🔒</span>
                  }
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
