'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { MAX_STUDENTS_PER_REQUEST, parseAliases } from '@/lib/students/accounts'
import { createClient } from '@/lib/supabase/client'

export type ClassStudent = {
  id: string
  /** `null` for a student who signed up alone and joined with the code. */
  number: number | null
  alias: string | null
  username: string
}

export type TeacherClass = {
  id: string
  name: string
  code: string
  students: ClassStudent[]
}

type Credential = { alias: string; number: number; pin: string }

const FIELD = 'w-full rounded-xl border border-[var(--border-card)] bg-[var(--surface-muted)] p-3 text-base text-foreground'

export default function TeacherClasses({ classes }: { classes: TeacherClass[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function createClass(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError('')
    const { error: rpcError } = await createClient().rpc('create_class', { p_name: name.trim() })
    setBusy(false)
    if (rpcError) {
      setError(
        rpcError.code === '42501'
          ? t('Akunmu belum terdaftar di sekolah. Hubungi admin.')
          : t('Gagal. Periksa koneksi lalu coba lagi.')
      )
      return
    }
    setName('')
    router.refresh()
  }

  return (
    <>
      <form onSubmit={createClass} className="eco-card mt-4 p-5 print:hidden">
        <label htmlFor="class-name" className="text-sm font-semibold text-foreground">{t('Buat kelas baru')}</label>
        <div className="mt-2 flex gap-2">
          <input id="class-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80}
            placeholder={t('Contoh: 7A')} className={FIELD} />
          <button type="submit" disabled={busy || !name.trim()} className="eco-btn-primary px-4 text-sm disabled:opacity-50">
            {t('Buat')}
          </button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-[var(--accent-red)]">{error}</p>}
      </form>

      {classes.length === 0 && (
        <p className="mt-4 text-sm text-[var(--text-muted)]">{t('Belum ada kelas.')}</p>
      )}
      {classes.map((item) => (
        <ClassCard key={item.id} item={item} />
      ))}
    </>
  )
}

function ClassCard({ item }: { item: TeacherClass }) {
  const { t } = useI18n()
  const router = useRouter()
  const [aliases, setAliases] = useState('')
  const [credentials, setCredentials] = useState<Credential[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const failed = () => setError(t('Gagal. Periksa koneksi lalu coba lagi.'))
  const names = parseAliases(aliases)

  async function addStudents(event: FormEvent) {
    event.preventDefault()
    if (names.length === 0 || names.length > MAX_STUDENTS_PER_REQUEST) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/teacher/students', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ classId: item.id, aliases: names }),
      })
      const body = (await response.json().catch(() => null)) as
        | { students?: Credential[]; requested?: number; error?: string }
        | null
      if (!response.ok || !body?.students) {
        if (body?.error === 'unavailable') setError(t('Pembuatan akun siswa belum tersedia di server ini.'))
        else failed()
      } else {
        setCredentials((previous) => [...previous, ...body.students!])
        // Keep the names that were not created so they can be retried.
        setAliases(names.slice(body.students.length).join('\n'))
        if (body.students.length < names.length) setError(t('Sebagian akun tidak dibuat.'))
        router.refresh()
      }
    } catch {
      failed()
    }
    setBusy(false)
  }

  async function resetPin(student: ClassStudent) {
    setError('')
    const { data, error: rpcError } = await createClient().rpc('reset_student_pin', { p_student_id: student.id })
    if (rpcError || typeof data !== 'string') return failed()
    setCredentials((previous) => [
      ...previous.filter((c) => c.number !== student.number),
      { alias: student.alias!, number: student.number!, pin: data },
    ])
  }

  async function remove(student: ClassStudent) {
    const issued = student.number !== null
    const label = student.alias ?? student.username
    const question = issued
      ? t('Hapus akun {name} beserta semua progresnya? Ini tidak bisa dibatalkan.', { name: label })
      : t('Keluarkan {name} dari kelas?', { name: label })
    if (!window.confirm(question)) return

    setError('')
    const supabase = createClient()
    const { error: rpcError } = issued
      ? await supabase.rpc('delete_student', { p_student_id: student.id })
      : await supabase.rpc('remove_class_member', { p_class_id: item.id, p_student_id: student.id })
    if (rpcError) return failed()
    setCredentials((previous) => previous.filter((c) => c.number !== student.number))
    router.refresh()
  }

  return (
    <section className="eco-card mt-4 p-5" aria-label={item.name} data-testid="teacher-class">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-foreground">{item.name}</h2>
        <p className="text-sm text-[var(--text-muted)]">
          {t('Kode kelas')}: <strong className="font-mono text-base text-foreground">{item.code}</strong>
        </p>
      </div>

      <Link href={`/teacher/class/${item.id}`} className="eco-btn-secondary mt-3 inline-block px-4 py-2 text-xs print:hidden">
        {t('Lihat hasil')}
      </Link>

      {credentials.length > 0 && (
        <div className="mt-3 rounded-xl border border-[var(--accent-amber)] p-3" data-testid="new-pins">
          <p className="text-sm font-semibold text-[var(--accent-amber)]">
            {t('Catat atau cetak sekarang. PIN tidak bisa dilihat lagi.')}
          </p>
          <table className="mt-2 w-full text-left text-sm text-foreground">
            <thead>
              <tr className="text-[var(--text-muted)]">
                <th scope="col">{t('Nomor siswa')}</th>
                <th scope="col">{t('Nama panggilan')}</th>
                <th scope="col">PIN</th>
              </tr>
            </thead>
            <tbody>
              {credentials.map((c) => (
                <tr key={c.number}>
                  <td>{c.number}</td>
                  <td>{c.alias}</td>
                  <td className="font-mono">{c.pin}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => window.print()} className="eco-btn-secondary mt-3 px-4 py-2 text-xs print:hidden">
            {t('Cetak')}
          </button>
        </div>
      )}

      <ul className="mt-3 divide-y divide-[var(--border-card)] print:hidden">
        {item.students.map((student) => (
          <li key={student.id} className="flex items-center justify-between gap-2 py-2" data-testid="class-student">
            <span className="min-w-0 text-sm text-foreground">
              {student.number !== null && <span className="mr-2 font-mono">{student.number}.</span>}
              {student.alias ?? student.username}
              {student.alias && <span className="ml-2 text-xs text-[var(--text-muted)]">{student.username}</span>}
            </span>
            <span className="flex shrink-0 gap-2">
              {student.number !== null && (
                <button type="button" onClick={() => void resetPin(student)} className="eco-btn-secondary px-3 py-2 text-xs">
                  {t('PIN baru')}
                </button>
              )}
              <button type="button" onClick={() => void remove(student)} className="rounded-[10px] border border-[var(--accent-red)] px-3 py-2 text-xs text-[var(--accent-red)]">
                {student.number !== null ? t('Hapus') : t('Keluarkan')}
              </button>
            </span>
          </li>
        ))}
      </ul>

      <form onSubmit={addStudents} className="mt-3 print:hidden">
        <label htmlFor={`aliases-${item.id}`} className="text-sm font-semibold text-foreground">
          {t('Tambah siswa')}
        </label>
        <p className="text-xs text-[var(--text-muted)]">
          {t('Satu nama panggilan atau nomor absen per baris, maksimal {max}. Jangan pakai nama lengkap.', { max: MAX_STUDENTS_PER_REQUEST })}
        </p>
        <textarea id={`aliases-${item.id}`} value={aliases} onChange={(e) => setAliases(e.target.value)} rows={3} className={`${FIELD} mt-2`} />
        <button type="submit" disabled={busy || names.length === 0 || names.length > MAX_STUDENTS_PER_REQUEST}
          className="eco-btn-primary mt-2 px-4 py-2 text-sm disabled:opacity-50">
          {busy ? t('Membuat akun...') : t('Buat akun siswa')}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-[var(--accent-red)]">{error}</p>}
    </section>
  )
}
