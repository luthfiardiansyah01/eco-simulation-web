import Link from 'next/link'
import { getTranslator } from '@/lib/i18n-server'

export default async function NotFound() {
  const { t } = await getTranslator()

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <span aria-hidden="true" className="text-5xl">🧭</span>
      <h1 className="text-2xl font-bold text-foreground">{t('Halaman tidak ditemukan')}</h1>
      <p className="text-sm text-[var(--text-muted)]">{t('Alamatnya salah, atau halaman ini belum ada.')}</p>
      <Link href="/" className="eco-btn-primary inline-flex min-h-12 items-center px-6 text-base font-bold">
        {t('Ke Beranda')}
      </Link>
    </main>
  )
}
