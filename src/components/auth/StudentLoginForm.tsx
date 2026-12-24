'use client'

import { useState, type FormEvent } from 'react'
import { useI18n } from '@/components/settings/PreferencesProvider'

const MESSAGES: Record<string, string> = {
  invalid: 'Kode kelas, nomor, atau PIN salah.',
  locked: 'Terlalu banyak percobaan. Tunggu 15 menit atau minta PIN baru ke guru.',
  unavailable: 'Masuk siswa belum tersedia. Coba lagi nanti.',
}

const FIELD = 'mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--surface-muted)] p-3 text-base text-foreground'

export default function StudentLoginForm() {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  const [number, setNumber] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/student/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), number: Number(number), pin }),
      })
      if (response.ok) {
        // A full load so every part of the app sees the new session.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign('/')
        return
      }
      const body = (await response.json().catch(() => null)) as { error?: string } | null
      setError(t(MESSAGES[body?.error ?? ''] ?? MESSAGES.unavailable))
    } catch {
      setError(t(MESSAGES.unavailable))
    }
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-sm text-[var(--text-muted)]">
      <label className="block">
        {t('Kode kelas')}
        <input required value={code} onChange={(e) => setCode(e.target.value)}
          autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={20} className={`${FIELD} uppercase`} />
      </label>
      <label className="block">
        {t('Nomor siswa')}
        <input required value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric" autoComplete="off" maxLength={3} className={FIELD} />
      </label>
      <label className="block">
        PIN
        <input required type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric" autoComplete="off" minLength={6} maxLength={6} className={FIELD} />
      </label>
      {error && <p role="alert" className="text-[var(--accent-red)]">{error}</p>}
      <button type="submit" disabled={loading} className="eco-btn-primary w-full py-3 disabled:opacity-60">
        {loading ? t('Memeriksa...') : t('Masuk')}
      </button>
    </form>
  )
}
