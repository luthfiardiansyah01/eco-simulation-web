import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackLink } from '@/components/layout/Navigation'
import ClassResults from '@/components/teacher/ClassResults'
import { MISSIONS } from '@/data/regions'
import { requireRole } from '@/lib/auth/roles'
import { localizeMission } from '@/lib/i18n-content'
import { getTranslator } from '@/lib/i18n-server'
import { getClassResults, getTeacherClasses } from '@/lib/supabase/teacher-server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Hasil siswa')} — VRASS` }
}

export default async function ClassResultsPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const session = await requireRole('teacher')
  const { classId } = await params
  const { language, t } = await getTranslator()

  const classes = await getTeacherClasses(session.userId)
  const item = classes?.find((c) => c.id === classId)
  if (classes && !item) notFound()
  const results = item ? await getClassResults(classId) : null

  const missions = MISSIONS.map((mission) => ({
    regionId: mission.regionId,
    level: mission.level,
    title: localizeMission(mission, language).title,
  }))

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-2xl">
        <BackLink href="/teacher" label={t('Kembali ke Area guru')} />
        <h1 className="mt-3 text-xl font-bold text-foreground">
          {t('Hasil siswa')}{item ? `: ${item.name}` : ''}
        </h1>
        {item && results ? (
          <ClassResults className={item.name} students={item.students} missions={missions} results={results} />
        ) : (
          <p role="alert" className="mt-3 text-sm text-[var(--accent-red)]">
            {t('Hasil belum dapat dimuat.')}
          </p>
        )}
      </div>
    </main>
  )
}
