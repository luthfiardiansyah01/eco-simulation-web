'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { createClient } from '@/lib/supabase/client'

/** Lets a signed-in user delete their own account. Hidden for guests. */
export default function DeleteAccount() {
  const { t } = useI18n()
  const router = useRouter()
  const [signedIn, setSignedIn] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return

    let cancelled = false
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!cancelled) setSignedIn(Boolean(data.user))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (!signedIn) return null

  const word = t('HAPUS')
  const matches = typed.trim().toUpperCase() === word

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!matches || busy) return
    setBusy(true)
    setError('')

    const failed = () => {
      setError(t('Akun belum terhapus. Periksa koneksi lalu coba lagi.'))
      setBusy(false)
    }

    try {
      const supabase = createClient()
      const { error: rpcError } = await supabase.rpc('delete_my_account')
      if (rpcError) {
        console.error('delete_my_account failed', rpcError)
        failed()
        if (rpcError.message?.includes('Delete your students first')) {
          setError(t('Hapus dulu semua akun siswa yang kamu buat di Area guru.'))
        }
        return
      }
      // The account is gone, so only the session on this device is left.
      await supabase.auth.signOut({ scope: 'local' })
    } catch (err) {
      console.error('Account deletion failed', err)
      failed()
      return
    }

    router.push('/')
    router.refresh()
  }

  return (
    <section className="eco-card p-5" style={{ borderColor: 'var(--accent-red)' }}>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent-red)]">
        {t('Hapus akun')}
      </h2>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        {t('Akun, progres misi, poin riset, dan pencapaian dihapus permanen dan tidak bisa dikembalikan.')}
      </p>

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="eco-btn-secondary mt-4 px-3 py-2 text-xs"
        >
          {t('Hapus akun saya')}
        </button>
      ) : (
        <form onSubmit={handleDelete} className="mt-4 space-y-3">
          <label className="block text-xs text-foreground">
            {t('Ketik {word} untuk konfirmasi', { word })}
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              className="mt-1 block w-full rounded-lg border border-[var(--border-card)] bg-[var(--input-bg)] px-3 py-2 text-sm text-foreground"
            />
          </label>
          {error && (
            <p role="alert" className="text-xs text-[var(--accent-red)]">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!matches || busy}
              className="rounded-[10px] border border-[var(--accent-red)] px-3 py-2 text-xs text-[var(--accent-red)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? t('Menghapus…') : t('Hapus permanen')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirming(false)
                setTyped('')
                setError('')
              }}
              className="eco-btn-secondary px-3 py-2 text-xs"
            >
              {t('Batal')}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
