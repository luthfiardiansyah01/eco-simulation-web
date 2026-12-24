'use client'

import { useState } from 'react'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { formatDate } from '@/lib/i18n'
import { findResult, summarize, toCsv, type MissionResult } from '@/lib/teacher/results'
import type { ClassStudent } from './TeacherClasses'

export type ResultMission = { regionId: string; level: number; title: string }

export default function ClassResults({
  className,
  students,
  missions,
  results,
}: {
  className: string
  students: ClassStudent[]
  missions: ResultMission[]
  results: MissionResult[]
}) {
  const { t, language } = useI18n()
  const [selected, setSelected] = useState(0)
  const mission = missions[selected]
  const summary = summarize(results, students.map((s) => s.id), mission.regionId, mission.level)

  function download() {
    const rows: (string | number | null)[][] = [[
      t('Nomor siswa'), t('Nama panggilan'), t('Nama samaran'), t('Misi'), t('Selesai'),
      t('Percobaan main'), t('Nilai kuis pertama'), t('Nilai kuis terbaik'), t('Jumlah soal'),
      t('Kuis dikerjakan'), t('Refleksi'), t('Aktivitas terakhir'),
    ]]
    for (const student of students) {
      for (const m of missions) {
        const r = findResult(results, student.id, m.regionId, m.level)
        rows.push([
          student.number, student.alias, student.username, m.title,
          r?.completed ? t('Ya') : t('Belum'), r?.attempts ?? 0, r?.firstScore ?? null,
          r?.bestScore ?? null, r?.total ?? null, r?.quizTries ?? 0, r?.reflection ?? null,
          r?.lastActivity ?? null,
        ])
      }
    }
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `hasil-${className.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (students.length === 0) {
    return <p className="mt-3 text-sm text-[var(--text-muted)]">{t('Belum ada siswa di kelas ini.')}</p>
  }

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('Misi')}>
        {missions.map((m, index) => (
          <button
            key={`${m.regionId}-${m.level}`}
            type="button"
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={`rounded-xl border px-3 py-2 text-sm ${index === selected
              ? 'border-[var(--accent-teal)] bg-[var(--surface-selected)] text-foreground'
              : 'border-[var(--border-card)] text-[var(--text-muted)]'}`}
          >
            {m.title}
          </button>
        ))}
      </div>

      <p className="eco-card mt-3 p-4 text-sm text-foreground" data-testid="mission-summary">
        {t('{done} dari {count} siswa menyelesaikan misi.', { done: summary.completed, count: students.length })}{' '}
        {summary.averagePercent === null
          ? t('Belum ada yang mengerjakan kuis.')
          : t('Rata-rata nilai kuis pertama {percent}% ({count} siswa).', {
              percent: summary.averagePercent,
              count: summary.quizzed,
            })}
      </p>

      <ul className="mt-3 space-y-2">
        {students.map((student) => {
          const r = findResult(results, student.id, mission.regionId, mission.level)
          return (
            <li key={student.id} className="eco-card p-4 text-sm" data-testid="student-result">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-foreground">
                  {student.number !== null && <span className="mr-2 font-mono">{student.number}.</span>}
                  {student.alias ?? student.username}
                </p>
                <p style={{ color: r?.completed ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                  {r?.completed ? t('✓ Selesai') : r?.attempts ? t('Sedang mencoba') : t('Belum main')}
                </p>
              </div>
              <p className="mt-1 text-[var(--text-muted)]">
                {r?.quizTries
                  ? t('Kuis: pertama {first}/{total}, terbaik {best}/{total} ({tries}x)', {
                      first: r.firstScore!, best: r.bestScore!, total: r.total!, tries: r.quizTries,
                    })
                  : t('Kuis belum dikerjakan')}
                {' · '}
                {t('Percobaan main: {count}', { count: r?.attempts ?? 0 })}
                {r?.lastActivity && ` · ${formatDate(r.lastActivity, language)}`}
              </p>
              {r?.reflection && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-[var(--accent-teal)]">{t('Baca refleksi')}</summary>
                  <p className="mt-1 whitespace-pre-wrap break-words text-foreground">{r.reflection}</p>
                </details>
              )}
            </li>
          )
        })}
      </ul>

      <div className="mt-4">
        <button type="button" onClick={download} className="eco-btn-secondary px-4 py-2 text-sm">
          {t('Unduh CSV (semua misi)')}
        </button>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t('Berkas ini berisi data siswa. Simpan di tempat aman dan hapus bila tidak diperlukan.')}
        </p>
      </div>
    </>
  )
}
