import type { Metadata } from 'next'
import { BackLink } from '@/components/layout/Navigation'
import RoleChooser from '@/components/auth/RoleChooser'
import RiverScene from '@/components/ui/RiverScene'
import StudentLoginForm from '@/components/auth/StudentLoginForm'
import { getTranslator } from '@/lib/i18n-server'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: `${t('Masuk siswa')} — VRASS` }
}

export default async function StudentLoginPage() {
  const { t } = await getTranslator()

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-sm">
        <BackLink href="/login" label={t('Kembali ke Masuk')} />
        <div className="mt-4">
          <RiverScene className="h-28 mb-4" />
          <RoleChooser current="student" />
        </div>
        <div className="eco-card p-6">
          <h1 className="text-xl font-bold text-foreground">{t('Masuk siswa')}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {t('Pakai kode kelas, nomor, dan PIN dari gurumu.')}
          </p>
          <StudentLoginForm />
        </div>
      </div>
    </main>
  )
}
