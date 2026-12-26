import Link from 'next/link'
import type { Metadata } from 'next'
import { getTranslator } from '@/lib/i18n-server'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()

  return {
    title: t('Kebijakan Privasi — VRASS'),
    description: t(
      'Privacy Policy for VRASS River Awareness Simulation System'
    ),
  }
}

export default async function PrivacyPage() {
  const { t } = await getTranslator()

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="min-h-11 inline-flex items-center gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--accent-green)] transition-colors mb-6">
          {t('← Kembali ke Menu')}
        </Link>

        <div className="eco-card p-6 mb-4">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-3xl">🔒</span>
            <div>
              <h1 className="text-2xl font-bold text-white">{t('Kebijakan Privasi')}</h1>
              <p className="text-xs text-[var(--text-muted)]">VRASS — Virtual River Awareness Simulation System</p>
            </div>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t('Terakhir diperbarui: Desember 2026')}</p>
        </div>

        <div className="space-y-4 text-sm text-[var(--text-muted)] leading-relaxed">

          <section className="eco-card p-5">
            <h2 className="text-sm font-semibold text-[var(--accent-green)] uppercase tracking-wide mb-3">{t('1. Informasi yang Kami Kumpulkan')}</h2>
            <p>{t('VRASS mengumpulkan informasi berikut saat kamu menggunakan aplikasi:')}</p>
            <ul className="mt-2 space-y-1 list-disc list-inside">
              <li>{t('Alamat email saat registrasi akun. Nama pengguna dibuat acak, bukan dari email atau nama asli')}</li>
              <li>{t('Data progres permainan (misi selesai, poin riset, pencapaian), riwayat percobaan misi (aksi yang dipilih, hasil, dan lama bermain), jawaban kuis, dan tulisan refleksi, yang bisa dilihat guru kelas yang kamu ikuti')}</li>
              <li>{t('Untuk akun siswa buatan guru: nama panggilan atau nomor absen yang diisi guru, hanya terlihat oleh guru itu. Akun ini tidak memakai email asli')}</li>
              <li>{t('Preferensi pengaturan aplikasi (volume, bahasa, notifikasi)')}</li>
              <li>{t('Masukan aplikasi yang kamu kirim sendiri: peranmu, dua penilaian, dan komentar. Disimpan tanpa akun atau nama')}</li>
            </ul>
          </section>

          <section className="eco-card p-5">
            <h2 className="text-sm font-semibold text-[var(--accent-teal)] uppercase tracking-wide mb-3">{t('2. Cara Kami Menggunakan Informasi')}</h2>
            <p>{t('Informasi yang dikumpulkan digunakan untuk:')}</p>
            <ul className="mt-2 space-y-1 list-disc list-inside">
              <li>{t('Menyimpan dan mensinkronisasi progres permainan antar perangkat')}</li>
              <li>{t('Meningkatkan pengalaman dan performa aplikasi')}</li>
            </ul>
            <p className="mt-2">{t('Kami tidak menampilkan peringkat publik atau data akun kepada pengguna lain.')}</p>
          </section>

          <section className="eco-card p-5">
            <h2 className="text-sm font-semibold text-[var(--accent-amber)] uppercase tracking-wide mb-3">{t('3. Penyimpanan Data')}</h2>
            <p>{t('Data pengguna disimpan secara aman menggunakan layanan Supabase dengan enkripsi standar industri. Kami tidak menjual atau membagikan data pribadi kamu kepada pihak ketiga.')}</p>
          </section>

          <section className="eco-card p-5">
            <h2 className="text-sm font-semibold text-[var(--accent-green)] uppercase tracking-wide mb-3">{t('4. Hak Pengguna')}</h2>
            <p>{t('Kamu memiliki hak untuk:')}</p>
            <ul className="mt-2 space-y-1 list-disc list-inside">
              <li>{t('Mengakses data pribadi yang kami simpan')}</li>
              <li>{t('Menghapus akun dan seluruh data terkait lewat Pengaturan, atau memintanya lewat kontak di bawah')}</li>
              <li>{t('Menggunakan aplikasi tanpa membuat akun (mode tamu)')}</li>
            </ul>
          </section>

          <section className="eco-card p-5">
            <h2 className="text-sm font-semibold text-[var(--accent-teal)] uppercase tracking-wide mb-3">{t('5. Kebijakan Anak-Anak')}</h2>
            <p>{t('VRASS ditujukan untuk pelajar usia 11–16 tahun. Anak hanya boleh membuat akun dengan izin orang tua, wali, atau guru. Tanpa akun, aplikasi tetap bisa dipakai sebagai tamu. Orang tua atau wali dapat meminta penghapusan data anak lewat kontak di bawah.')}</p>
          </section>

          <section className="eco-card p-5">
            <h2 className="text-sm font-semibold text-[var(--accent-amber)] uppercase tracking-wide mb-3">{t('6. Kontak')}</h2>
            <p>{t('Jika ada pertanyaan mengenai kebijakan privasi ini, hubungi kami di:')}</p>
            <p className="mt-2 text-[var(--accent-green)] font-medium">sailashop24@gmail.com</p>
          </section>

        </div>

        <p className="text-center text-xs text-[var(--text-muted)] mt-8">
          {t('© 2026 VRASS — Virtual River Awareness Simulation System')}
        </p>
      </div>
    </main>
  )
}
