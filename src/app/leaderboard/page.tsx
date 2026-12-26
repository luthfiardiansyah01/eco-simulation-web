import type { Metadata } from 'next'
import SoundLink from '@/components/audio/SoundLink'
import { getTranslator } from '@/lib/i18n-server'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Leaderboard')} — VRASS` }
}

/**
 * The public ranking is closed to protect students. The board itself is kept in
 * `components/leaderboard/LeaderboardBoard.tsx` for the class ranking.
 */
export default async function LeaderboardPage() {
  const { t } = await getTranslator()

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-2xl">
        <SoundLink
          href="/"
          className="min-h-11 mb-5 inline-flex items-center gap-2 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--accent-green)]"
        >
          {t('← Kembali ke Menu')}
        </SoundLink>
        <div className="eco-card p-6 text-center">
          <h1 className="text-xl font-bold text-foreground">{t('Leaderboard')}</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t('Peringkat publik ditutup untuk melindungi data siswa. Peringkat per kelas akan menyusul.')}
          </p>
        </div>
      </div>
    </main>
  )
}
