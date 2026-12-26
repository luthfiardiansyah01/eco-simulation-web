import type { Metadata } from 'next'
import SoundLink from '@/components/audio/SoundLink'
import TeacherClasses from '@/components/teacher/TeacherClasses'
import { requireRole } from '@/lib/auth/roles'
import { getTeacherClasses } from '@/lib/supabase/teacher-server'
import { getTranslator } from '@/lib/i18n-server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Area guru')} — VRASS` }
}

export default async function TeacherPage() {
  const session = await requireRole('teacher')
  const { t } = await getTranslator()
  const classes = await getTeacherClasses(session.userId)

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-2xl">
        <SoundLink
          href="/"
          className="min-h-11 mb-5 inline-flex print:hidden items-center gap-2 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--accent-green)]"
        >
          {t('← Kembali ke Menu')}
        </SoundLink>
        <h1 className="text-xl font-bold text-foreground">{t('Area guru')}</h1>
        {classes === null ? (
          <p role="alert" className="mt-3 text-sm text-[var(--accent-red)]">
            {t('Data kelas tidak dapat dimuat.')}
          </p>
        ) : (
          <TeacherClasses classes={classes} />
        )}
      </div>
    </main>
  )
}
