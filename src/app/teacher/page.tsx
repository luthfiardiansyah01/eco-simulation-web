import type { Metadata } from 'next'
import SoundLink from '@/components/audio/SoundLink'
import { requireRole } from '@/lib/auth/roles'
import { getTranslator } from '@/lib/i18n-server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Area guru')} — VRASS` }
}

export default async function TeacherPage() {
  await requireRole('teacher')
  const { t } = await getTranslator()

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-2xl">
        <SoundLink
          href="/"
          className="mb-5 inline-flex items-center gap-2 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--accent-green)]"
        >
          {t('← Kembali ke Menu')}
        </SoundLink>
        <div className="eco-card p-6">
          <h1 className="text-xl font-bold text-foreground">{t('Area guru')}</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t('Pengelolaan kelas akan tersedia di tahap berikutnya.')}
          </p>
        </div>
      </div>
    </main>
  )
}
