import type { Metadata } from 'next'
import FloodMonitor from '@/components/flood/FloodMonitor'
import Stakeholders from '@/components/flood/Stakeholders'
import { BackLink, Breadcrumbs } from '@/components/layout/Navigation'
import { getTranslator } from '@/lib/i18n-server'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Pantau Banjir')} — VRASS` }
}

export default async function FloodPage() {
  const { t } = await getTranslator()

  return (
    <main className="relative min-h-screen overflow-hidden p-6">
      <div className="pointer-events-none absolute right-[-60px] top-[-60px] h-72 w-72 rounded-full bg-[var(--decor-teal)] blur-3xl" />

      <div className="relative z-10 mx-auto max-w-5xl">
        <div className="mb-6">
          <BackLink href="/" label={t('Kembali ke Menu')} />

          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]/70 p-4">
            <span className="text-3xl leading-none" aria-hidden="true">🌊</span>
            <div>
              <Breadcrumbs
                items={[
                  { label: t('Beranda'), href: '/' },
                  { label: t('Pantau Banjir') },
                ]}
                ariaLabel={t('Navigasi halaman')}
              />
              <h1 className="mt-1 text-2xl font-bold text-foreground">
                {t('Pantau Banjir Hulu-Hilir')}
              </h1>
              <p className="text-sm font-semibold text-foreground">
                {t('Sungai Citarum, Bandung Raya')}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t('Lihat bagaimana kenaikan air di hulu merambat ke hilir dan kapan sekolah serta komunitas perlu bersiap.')}
              </p>
            </div>
          </div>
        </div>

        <FloodMonitor />
        <Stakeholders />
      </div>
    </main>
  )
}
