import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackLink } from '@/components/layout/Navigation'
import LessonActivity from '@/components/learning/LessonActivity'
import { findLesson } from '@/data/lessons'
import { MISSIONS } from '@/data/regions'
import { localizeMission } from '@/lib/i18n-content'
import { getTranslator } from '@/lib/i18n-server'
import { getReflection } from '@/lib/supabase/lessons-server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Kuis dan refleksi')} — VRASS` }
}

export default async function LearnPage({
  params,
}: {
  params: Promise<{ regionId: string; level: string }>
}) {
  const { regionId, level } = await params
  const levelNumber = Number(level)
  const lesson = findLesson(regionId, levelNumber)
  const mission = MISSIONS.find((m) => m.regionId === regionId && m.level === levelNumber)
  if (!lesson || !mission) notFound()

  const { language, t } = await getTranslator()
  const savedReflection = await getReflection(regionId, levelNumber)

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-2xl">
        <BackLink href={`/mission/${regionId}`} label={t('Kembali ke Daftar Misi')} />

        <div className="eco-card my-4 p-5">
          <h1 className="text-xl font-bold text-foreground">{t('Kuis dan refleksi')}</h1>
          <p className="text-sm text-[var(--text-muted)]">{localizeMission(mission, language).title}</p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--accent-teal)]">
            {t('Tujuan belajar')}
          </p>
          <p className="mt-1 text-sm text-foreground">{lesson.objective[language]}</p>
        </div>

        <LessonActivity lesson={lesson} savedReflection={savedReflection} />
      </div>
    </main>
  )
}
