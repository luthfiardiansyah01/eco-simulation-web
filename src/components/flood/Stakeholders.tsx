import { getTranslator } from '@/lib/i18n-server'

// Public information only. None of these are partners of VRASS, so the list
// carries no logos or personal contacts.
const STAKEHOLDERS = [
  { name: 'BBWS Citarum', role: 'Balai pemerintah pusat yang mengelola sungai dan memantau tinggi air, termasuk pos di Teras Cikapundung.' },
  { name: 'Satgas Citarum Harum', role: 'Satuan tugas yang membersihkan dan memulihkan sungai di daerah aliran Citarum.' },
  { name: 'BPBD Kota Bandung', role: 'Badan penanggulangan bencana kota.' },
  { name: 'Taman Hutan Raya Ir. H. Djuanda', role: 'Pengelola kawasan hutan di Dago, bagian hulu aliran.' },
  { name: 'Kelurahan Dago, Kecamatan Coblong', role: 'Pemerintah setempat bagi warga di bantaran sungai.' },
  { name: 'Komunitas Cika-Cika', role: 'Komunitas warga Dago yang menjaga bantaran dan mengajak sekolah belajar di sungai.' },
  { name: 'Bugasil (Ibu-ibu Gang Siliwangi)', role: 'Kelompok warga yang rutin membersihkan sungai.' },
  { name: 'Sekolah, siswa, dan warga bantaran', role: 'Mengamati sungai, tidak membuang sampah, dan mengikuti peringatan resmi.' },
] as const

/** Who looks after the Cikapundung around Dago. */
export default async function Stakeholders() {
  const { t } = await getTranslator()

  return (
    <details className="mt-5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]/70 p-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-foreground">
        {t('Pihak terkait Sungai Cikapundung (Dago)')}
      </summary>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        {t('Cikapundung mengalir melewati Dago lalu bermuara ke Citarum. Daftar ini untuk informasi saja: mereka bukan mitra VRASS.')}
      </p>
      <ul className="mt-3 space-y-3">
        {STAKEHOLDERS.map(({ name, role }) => (
          <li key={name}>
            <p className="text-sm font-semibold text-foreground">{t(name)}</p>
            <p className="text-xs text-[var(--text-muted)]">{t(role)}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}
