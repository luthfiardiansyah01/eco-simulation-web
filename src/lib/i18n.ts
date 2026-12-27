export type Language = 'id' | 'en'

export const DEFAULT_LANGUAGE: Language = 'id'
export const LANGUAGE_COOKIE = 'ecosim_language'
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export type TranslationVars = Record<string, string | number>
export type Translator = (source: string, vars?: TranslationVars) => string

export function normalizeLanguage(value: unknown): Language {
  return value === 'en' ? 'en' : DEFAULT_LANGUAGE
}

/**
 * English copy keyed by the Indonesian source string. Keeping the source as
 * the key makes it easy to add new UI copy without inventing a second naming
 * scheme, and the Indonesian version always remains readable in the code.
 */
const EN: Record<string, string> = {
  // Home launch screen
  '▶ Mulai Bermain': '▶ Start Playing',
  'Main lagi': 'Play again',
  'Online': 'Online',
  'Offline': 'Offline',
  'Tidak ada internet. Sambungkan dulu agar permainan dan data bisa dimuat.': 'No internet. Connect so the game and data can load.',
  'Bisa langsung main, tanpa daftar.': 'Play right away, no sign-up.',
  'Simulasi untuk belajar': 'A simulation for learning',
  'Siapa kamu?': 'Who are you?',
  'Siswa': 'Student',
  'Guru': 'Teacher',
  'Warga': 'Resident',
  'Pakai kode kelas': 'Use a class code',
  'Masuk akun guru': 'Teacher sign-in',
  'Tanpa daftar': 'No sign-up',
  '📧 Daftar pakai email untuk menyimpan progres': '📧 Sign up with email to save progress',
  'Di bawah 18 tahun? Minta izin orang tua atau guru dulu.': 'Under 18? Ask a parent or teacher first.',
  'Lihat semua mode': 'See all modes',
  'Pilih wilayah dan misi': 'Choose a region and mission',
  // Flood page guide
  'Ulangi panduan': 'Replay the guide',
  'Lewati panduan': 'Skip the guide',
  'Lanjut': 'Next',
  'Status peringatan': 'Warning status',
  'Arti peringatan': 'What the warnings mean',
  'Ini keadaan sungai di hilir, sekarang atau perkiraan. Di mode ini angkanya hanya simulasi.': 'This is the river downstream, now or forecast. In this mode the numbers are simulated.',
  'Tiga pos mengukur air dan hujan. "Tidak tersedia" berarti datanya tidak ada, bukan berarti aman.': 'Three posts measure water and rain. "Unavailable" means there is no data, not that it is safe.',
  'Pilih skenario, lalu tekan Mulai. Tombol Ulang kembali ke awal.': 'Choose a scenario, then press Start. Reset goes back to the beginning.',
  'Waspada: air mulai naik. Siapkan tas darurat.': 'Watch: the water is rising. Pack an emergency bag.',
  'Siaga: bersiap mengungsi.': 'Prepare: get ready to evacuate.',
  'Awas: segera ke titik evakuasi.': 'Danger: go to the evacuation point now.',
  'Kemenangan belum tersimpan': 'Your win is not saved',
  'Kalau keluar sekarang, kemenanganmu hilang. Coba simpan lagi dulu.': 'If you leave now, your win is lost. Try saving again first.',
  'Tetap di sini': 'Stay here',
  'Keluar tanpa menyimpan': 'Leave without saving',
  'Keluar dari permainan?': 'Leave the game?',
  'Permainan belum selesai. Kalau keluar, kamu mulai dari awal.': 'This game is not finished. If you leave, you start over.',
  // Level 2 in seasons
  'Pos pemantau': 'Lookout post',
  'Dari sini drone bisa memotret seluruh hutan.': 'From here a drone can photograph the whole forest.',
  'Peta drone: penebangan ada di {block}.': 'Drone map: the logging is in {block}.',
  'Warga mendengar suara gergaji di hutan, tetapi belum jelas di blok mana.': 'Residents hear saws in the forest, but it is not clear in which block.',
  'Drone melihat penebangan di blok ini.': 'The drone saw logging in this block.',
  'Drone tidak melihat penebangan di blok ini.': 'The drone saw no logging in this block.',
  'Blok Mata Air': 'Spring Block',
  'Blok Bukit': 'Hill Block',
  'Blok Lembah': 'Valley Block',
  'Kampung': 'Village',
  'Sebagian warga menebang pohon karena tidak punya penghasilan lain.': 'Some residents cut trees because they have no other income.',
  'Lahan gundul': 'Bare land',
  'Satwa kehilangan rumah. Pohon asli butuh dua musim; pohon cepat tumbuh langsung hijau.': 'Animals have lost their home. Native trees need two seasons; fast-growing trees turn green at once.',
  'Terbangkan drone': 'Fly the drone',
  'Hutan sudah dipetakan': 'Forest mapped',
  'Kirim patroli': 'Send a patrol',
  'Patroli sudah bertugas musim ini': 'The patrol is already out this season',
  'Bantu usaha lain untuk warga': 'Help residents find other work',
  'Warga sudah dibantu': 'Residents helped',
  'Tanam pohon asli': 'Plant native trees',
  'Tanam pohon cepat tumbuh': 'Plant fast-growing trees',
  'Lahan sudah ditanami': 'Land planted',
  '{action} ke {block}': '{action} to {block}',
  'Akhir musim {season}': 'End of season {season}',
  'Musim {season} dari {total}': 'Season {season} of {total}',
  'Musim {season}': 'Season {season}',
  'Habitat satwa': 'Wildlife habitat',
  'Musim berganti': 'The season changes',
  'Lanjut ke musim {season}': 'Continue to season {season}',
  '🎉 Satwa kembali!': '🎉 The animals are back!',
  'Hutan belum pulih': 'The forest has not recovered',
  'Warga belum punya usaha lain, jadi pembalakan akan kembali.': 'Residents still have no other work, so logging will return.',
  'Belum ada pohon asli yang cukup besar untuk satwa.': 'There are no native trees big enough for the animals yet.',
  '💬 Diskusikan: mengapa patroli saja tidak cukup? Mengapa hutan yang hijau belum tentu menjadi rumah satwa?': '💬 Discuss: why are patrols alone not enough? Why is a green forest not always a home for animals?',
  'Target: habitat satwa minimal {target} dalam {seasons} musim. Cari tahu dulu, lindungi, lalu pulihkan.': 'Goal: wildlife habitat of at least {target} within {seasons} seasons. Find out first, protect, then restore.',
  'Baca petunjuknya, lalu putuskan. Kalau rencanamu selesai, akhiri musim.': 'Read the clue, then decide. When your plan is ready, end the season.',
  'Dana musim ini tidak cukup.': 'Not enough money this season.',
  '🍂 Akhiri musim': '🍂 End the season',
  'Warga sudah punya usaha lain. Tidak ada lagi pembalakan.': 'Residents have other work now. There is no more logging.',
  'Patrolimu tepat di {block}. Pembalakan terhenti, tetapi hanya untuk musim ini.': 'Your patrol was right, in {block}. Logging stopped, but only for this season.',
  'Patrolimu ada di blok yang salah. Pembalakan terjadi di {block}.': 'Your patrol was in the wrong block. The logging happened in {block}.',
  'Tidak ada patroli. Pembalakan berlanjut di {block}.': 'There was no patrol. Logging continued in {block}.',
  'Bibit yang tidak dijaga ikut ditebang.': 'The unguarded seedlings were cut down too.',
  'Pohon asli sudah tumbuh dan satwa mulai kembali.': 'The native trees have grown and animals are returning.',
  'Pohon asli masih muda. Satwa belum bisa tinggal di sana.': 'The native trees are still young. Animals cannot live there yet.',
  'Hutan tampak hijau, tetapi satwa tidak menemukan makanan di pohon cepat tumbuh.': 'The forest looks green, but animals find no food in fast-growing trees.',
  'Lahan masih gundul.': 'The land is still bare.',
  'Warga mulai beralih usaha. Pengaruhnya terasa mulai musim depan.': 'Residents are changing their work. It takes effect from next season.',
  'Ketuk lokasi dan cari tahu apa yang terjadi di hutan.': 'Tap a place and find out what is happening in the forest.',
  'Lindungi dan pulihkan. Dana tiap musim terbatas.': 'Protect and restore. Money is limited each season.',
  'Akhiri musim, lihat akibatnya, lalu perbaiki rencana di musim berikutnya.': 'End the season, see what happens, then improve the plan next season.',
  'Dana tiap musim lebih banyak, jadi ada ruang untuk satu pilihan keliru.': 'More money each season, so there is room for one wrong choice.',
  'Dana cukup': 'Enough money',
  'Dana cukup bila kamu mencari tahu dulu sebelum bertindak.': 'Enough if you find out before acting.',
  'Hampir tidak boleh ada pilihan yang sia-sia.': 'There is hardly room for a wasted choice.',
  '🪙 Dana musim {season}': '🪙 Season {season} money',
  '🦋 Habitat': '🦋 Habitat',
  'Kesulitan hanya memengaruhi dana. Ada {seasons} musim, dan objektif serta hadiah tetap sama.': 'Difficulty only changes the money. There are {seasons} seasons, and the objective and reward stay the same.',
  // Level 1 with rounds
  'Selesaikan Level 1 dulu agar kemenangan ini tersimpan.': 'Complete Level 1 first so this win can be saved.',
  'Ronde {round} dari {total}': 'Round {round} of {total}',
  'Hujan ronde {round}': 'Rain after round {round}',
  'Ronde {round}': 'Round {round}',
  '{coins} koin': '{coins} coins',
  '{value} / target {target}': '{value} / target {target}',
  'Hujan turun': 'It rains',
  'Lanjut ke ronde {round}': 'Continue to round {round}',
  '🎉 Sungai pulih!': '🎉 The river has recovered!',
  'Sungai belum pulih': 'The river has not recovered',
  'Sampah masih masuk ke sungai.': 'Rubbish is still getting into the river.',
  'Limbah rumah belum diolah.': 'Household wastewater is not treated yet.',
  'Tebing masih tergerus hujan.': 'The bank is still washing away in the rain.',
  'tidak ada tindakan': 'no action',
  '💬 Diskusikan: mengapa sampah bisa kembali setelah diangkut? Mengapa pohon tidak langsung menahan tanah?': '💬 Discuss: why can rubbish come back after it is collected? Why do trees not hold the soil straight away?',
  'Target: kualitas air minimal {target} dalam {rounds} ronde. Dana tidak cukup untuk semuanya, jadi pilih dengan cermat.': 'Goal: water quality of at least {target} within {rounds} rounds. You cannot afford everything, so choose carefully.',
  'Ketuk sebuah lokasi untuk menyelidikinya.': 'Tap a place to investigate it.',
  'Baca petunjuknya, lalu putuskan. Kalau rencanamu selesai, turunkan hujan.': 'Read the clue, then decide. When your plan is ready, let it rain.',
  '✓ dikerjakan': '✓ done',
  'Dana ronde ini tidak cukup.': 'Not enough money this round.',
  '🌧️ Turunkan hujan': '🌧️ Let it rain',
  'Penyimpanan untuk permainan ini belum aktif di server.': 'Saving for this game is not active on the server yet.',
  'Bantaran sungai': 'Riverbank',
  'Sampah plastik menumpuk. Kata warga, bulan lalu sudah diangkut, tetapi muncul lagi.': 'Plastic rubbish is piling up. Residents say it was collected last month, but it came back.',
  'Angkut sampah': 'Collect rubbish',
  'Sampah sudah diangkut': 'Rubbish collected',
  'Permukiman warga': 'Village homes',
  'Banyak rumah membuang sampah ke sungai karena belum punya kebiasaan lain.': 'Many homes throw rubbish into the river because they have no other habit yet.',
  'Ajak dan edukasi warga': 'Educate residents',
  'Warga sudah diedukasi': 'Residents educated',
  'Saluran pembuangan': 'Drain outlet',
  'Air sabun dan limbah dapur keluar dari pipa setiap hari, hujan atau tidak.': 'Soapy water and kitchen waste pour from the pipe every day, rain or not.',
  'Bangun pengolah limbah': 'Build wastewater treatment',
  'Pengolah limbah sudah dibangun': 'Wastewater treatment built',
  'Tebing sungai': 'River slope',
  'Tanahnya gundul. Setiap hujan air berubah cokelat. Bibit pohon butuh waktu untuk berakar.': 'The soil is bare. Every rain turns the water brown. Seedlings need time to take root.',
  'Tanam pohon': 'Plant trees',
  'Pohon sudah ditanam': 'Trees planted',
  'Lubuk ikan': 'Fish pool',
  'Ikan megap-megap di permukaan karena air kekurangan oksigen.': 'Fish are gasping at the surface because the water is short of oxygen.',
  'Pasang aerator': 'Install an aerator',
  'Aerator sedang menyala': 'Aerator running',
  'Sampah yang menumpuk hanyut ke sungai.': 'The piled rubbish washes into the river.',
  'Sampah kembali lagi: warga masih membuangnya ke sungai.': 'The rubbish is back: residents still throw it into the river.',
  'Sampah tidak kembali karena warga tidak lagi membuangnya ke sungai.': 'The rubbish does not return because residents no longer throw it into the river.',
  'Air sabun dan limbah dapur masih mengalir ke sungai.': 'Soapy water and kitchen waste still flow into the river.',
  'Limbah rumah diolah dulu sebelum masuk ke sungai.': 'Household waste is treated before it reaches the river.',
  'Pohon masih muda, akarnya belum kuat menahan tanah. Air menjadi cokelat.': 'The trees are young and their roots cannot hold the soil yet. The water turns brown.',
  'Tanah tebing tergerus hujan. Air menjadi cokelat.': 'Rain washes the slope away. The water turns brown.',
  'Akar pohon menahan tanah tebing. Air tidak lagi cokelat.': 'Tree roots hold the slope. The water is no longer brown.',
  'Aerator hanya membantu sebentar: ikan kekurangan oksigen lagi.': 'The aerator only helps briefly: the fish are short of oxygen again.',
  'Dana lebih banyak': 'More money',
  'Dana pas-pasan': 'Just enough money',
  'Dana sangat ketat': 'Very tight money',
  'Dana tiap ronde lebih banyak, jadi lebih banyak pilihan yang berhasil.': 'More money each round, so more choices succeed.',
  'Dana cukup untuk mengatasi semua sumber pencemaran bila urutannya tepat.': 'Enough to treat every source of pollution if the order is right.',
  'Dana ronde pertama lebih sedikit. Hampir tidak boleh ada pilihan yang sia-sia.': 'Less money in the first round. There is hardly room for a wasted choice.',
  'Ketuk lokasi di peta dan baca petunjuknya.': 'Tap a place on the map and read its clue.',
  'Pilih tindakan. Dana tiap ronde terbatas.': 'Choose actions. Money is limited each round.',
  'Turunkan hujan, lihat akibatnya, lalu perbaiki rencana di ronde berikutnya.': 'Let it rain, see what happens, then improve the plan next round.',
  '🪙 Dana ronde {round}': '🪙 Round {round} money',
  '🎯 Target': '🎯 Target',
  'Kesulitan hanya memengaruhi dana. Ada {rounds} ronde, dan objektif serta hadiah tetap sama.': 'Difficulty only changes the money. There are {rounds} rounds, and the objective and reward stay the same.',
  // Class results
  'Hasil siswa': 'Student results',
  'Kembali ke Area guru': 'Back to teacher area',
  'Hasil belum dapat dimuat.': 'Results could not be loaded.',
  'Lihat hasil': 'View results',
  'Belum ada siswa di kelas ini.': 'No students in this class yet.',
  '{done} dari {count} siswa menyelesaikan misi.': '{done} of {count} students completed the mission.',
  'Belum ada yang mengerjakan kuis.': 'Nobody has taken the quiz yet.',
  'Rata-rata nilai kuis pertama {percent}% ({count} siswa).': 'Average first quiz score {percent}% ({count} students).',
  '✓ Selesai': '✓ Completed',
  'Sedang mencoba': 'In progress',
  'Belum main': 'Not played',
  'Kuis: pertama {first}/{total}, terbaik {best}/{total} ({tries}x)': 'Quiz: first {first}/{total}, best {best}/{total} ({tries}x)',
  'Kuis belum dikerjakan': 'Quiz not taken',
  'Percobaan main: {count}': 'Plays: {count}',
  'Baca refleksi': 'Read reflection',
  'Unduh CSV (semua misi)': 'Download CSV (all missions)',
  'Berkas ini berisi data siswa. Simpan di tempat aman dan hapus bila tidak diperlukan.': 'This file holds student data. Keep it safe and delete it when no longer needed.',
  'Nama samaran': 'Pseudonym',
  'Selesai': 'Completed',
  'Percobaan main': 'Plays',
  'Nilai kuis pertama': 'First quiz score',
  'Nilai kuis terbaik': 'Best quiz score',
  'Jumlah soal': 'Questions',
  'Kuis dikerjakan': 'Quiz tries',
  'Refleksi': 'Reflection',
  'Aktivitas terakhir': 'Last activity',
  'Ya': 'Yes',
  'Belum': 'No',
  // Student accounts and teacher area
  'Untuk akun siswa buatan guru: nama panggilan atau nomor absen yang diisi guru, hanya terlihat oleh guru itu. Akun ini tidak memakai email asli': 'For student accounts made by a teacher: the nickname or register number the teacher enters, visible only to that teacher. These accounts use no real email address',
  'Masuk siswa': 'Student sign-in',
  'Pakai kode kelas, nomor, dan PIN dari gurumu.': 'Use the class code, number, and PIN from your teacher.',
  'Kode kelas': 'Class code',
  'Nomor siswa': 'Student number',
  'Memeriksa...': 'Checking...',
  'Kode kelas, nomor, atau PIN salah.': 'Wrong class code, number, or PIN.',
  'Terlalu banyak percobaan. Tunggu 15 menit atau minta PIN baru ke guru.': 'Too many attempts. Wait 15 minutes or ask your teacher for a new PIN.',
  'Masuk siswa belum tersedia. Coba lagi nanti.': 'Student sign-in is not available. Try again later.',
  'Akunmu belum terdaftar di sekolah. Hubungi admin.': 'Your account is not assigned to a school. Contact an administrator.',
  'Gagal. Periksa koneksi lalu coba lagi.': 'Failed. Check your connection and try again.',
  'Buat kelas baru': 'Create a class',
  'Contoh: 7A': 'Example: 7A',
  'Buat': 'Create',
  'Belum ada kelas.': 'No classes yet.',
  'Pembuatan akun siswa belum tersedia di server ini.': 'Creating student accounts is not available on this server.',
  'Sebagian akun tidak dibuat.': 'Some accounts were not created.',
  'Hapus akun {name} beserta semua progresnya? Ini tidak bisa dibatalkan.': 'Delete the account of {name} and all its progress? This cannot be undone.',
  'Keluarkan {name} dari kelas?': 'Remove {name} from the class?',
  'Catat atau cetak sekarang. PIN tidak bisa dilihat lagi.': 'Write down or print now. PINs cannot be shown again.',
  'Nama panggilan': 'Nickname',
  'Cetak': 'Print',
  'PIN baru': 'New PIN',
  'Hapus': 'Delete',
  'Keluarkan': 'Remove',
  'Tambah siswa': 'Add students',
  'Satu nama panggilan atau nomor absen per baris, maksimal {max}. Jangan pakai nama lengkap.': 'One nickname or register number per line, at most {max}. Do not use full names.',
  'Membuat akun...': 'Creating accounts...',
  'Buat akun siswa': 'Create student accounts',
  'Data kelas tidak dapat dimuat.': 'Classes could not be loaded.',
  'Akun': 'Account',
  'Hapus dulu semua akun siswa yang kamu buat di Area guru.': 'First delete all student accounts you created in the teacher area.',
  'Panel Aksi': 'Action Panel',
  'Peta Isometrik': 'Isometric Map',
  'Di layar gameplay, panel status menampilkan kondisi lingkungan: Polusi, Biodiversitas, Kualitas Air, dan Populasi Ikan. Pantau terus agar tidak melewatkan peringatan!': 'In gameplay, the status panel shows the environment: Pollution, Biodiversity, Water Quality, and Fish Population. Keep watching so you do not miss warnings!',
  'Panel Status': 'Status Panel',
  'Pantau panel status lingkungan.': 'Watch the environment status panel.',
  'Pantau status lingkungan saat bermain.': 'Watch the environment status as you play.',
  // Cause and effect
  'Sampah diangkat, jadi pembusukan yang menghabiskan oksigen berkurang.': 'Waste is removed, so there is less decay using up oxygen.',
  'Pohon memberi tempat hidup dan makanan bagi lebih banyak makhluk.': 'Trees give more living things a home and food.',
  'Filter menahan kotoran, sehingga air membaik dan ikan bisa kembali.': 'The filter traps dirt, so the water improves and fish can return.',
  'Drone hanya memetakan masalah. Alam pulih lewat tindakan setelahnya.': 'Drones only map problems. Nature recovers through what you do next.',
  'Memeriksa air memberi informasi, tetapi tidak mengubah sungai.': 'Testing the water gives information but does not change the river.',
  'Kualitas Air': 'Water Quality',
  'Populasi Ikan': 'Fish Population',
  // Quiz and reflection
  'Kuis dan refleksi': 'Quiz and reflection',
  '📝 Kuis dan refleksi': '📝 Quiz and reflection',
  'Tujuan belajar': 'Learning objective',
  'Sudah pernah bermain? Buka kuis dan refleksi': 'Already played? Open the quiz and reflection',
  'Pertanyaan {number}': 'Question {number}',
  '✓ Benar': '✓ Correct',
  '✗ Belum tepat. Jawabannya: {answer}': '✗ Not quite. The answer is: {answer}',
  'Periksa Jawaban': 'Check Answers',
  'Jawab semua pertanyaan dulu': 'Answer every question first',
  'Skor: {score} dari {total}': 'Score: {score} of {total}',
  'Menyimpan...': 'Saving...',
  'Simpan lagi': 'Save again',
  'Kerjakan lagi': 'Try again',
  'Tersimpan.': 'Saved.',
  'Kamu bermain sebagai tamu, jadi ini tidak disimpan.': 'You are playing as a guest, so this is not saved.',
  'Penyimpanan belum tersedia, jadi ini tidak disimpan.': 'Saving is not available yet, so this is not saved.',
  'Gagal menyimpan. Periksa koneksi lalu coba lagi.': 'Could not save. Check your connection and try again.',
  'Gurumu di kelas bisa membaca tulisan ini. Jangan tulis nama, alamat, atau nomor telepon.': 'Your class teacher can read this. Do not write names, addresses, or phone numbers.',
  'Simpan refleksi': 'Save reflection',
  // Shared navigation and actions
  '← Kembali ke Menu': '← Back to Menu',
  '← Kembali ke Wilayah': '← Back to Regions',
  '← Kembali ke Daftar Misi': '← Back to Mission List',
  '← Kembali ke Beranda': '← Back to Home',
  '← Kembali ke Masuk': '← Back to Sign In',
  '← Kembali ke halaman masuk': '← Back to sign in',
  '← Kembali sebagai tamu': '← Continue as guest',
  '← Kembali': '← Back',
  'Kembali': 'Back',
  'Kembali ke Menu': 'Back to Menu',
  'Kembali ke Wilayah': 'Back to Regions',
  'Kembali ke Daftar Misi': 'Back to Mission List',
  'Kembali ke Beranda': 'Back to Home',
  'Kembali ke Masuk': 'Back to Sign In',
  'Masuk': 'Sign In',
  'Daftar': 'Sign Up',
  'Keluar': 'Sign Out',
  'Profil': 'Profile',
  'Pengaturan': 'Settings',
  'Tutorial': 'Tutorial',
  'Leaderboard': 'Leaderboard',
  'Minta Kode Baru': 'Request a New Code',
  'Coba lagi': 'Try again',
  'Segarkan': 'Refresh',
  'Segera Hadir': 'Coming Soon',
  'Terkunci': 'Locked',
  'SELESAI': 'COMPLETE',
  'MAIN': 'PLAY',
  'TERKUNCI': 'LOCKED',
  'KAMU': 'YOU',
  'DIPILIH': 'SELECTED',
  'Memuat...': 'Loading...',
  'Memuat simulasi...': 'Loading simulation...',
  'Memuat achievement...': 'Loading achievements...',
  'Memuat leaderboard': 'Loading leaderboard',
  'Aktif': 'Active',
  'Nonaktif': 'Disabled',
  'Poin': 'Points',
  'Misi': 'Missions',
  'Wilayah': 'Region',
  'Progres': 'Progress',
  'Kesulitan': 'Difficulty',
  'Peringkat': 'Rank',
  'Tips': 'Tips',
  'Player': 'Player',

  // Home
  'Simulasi Ekosistem Sungai': 'River Ecosystem Simulation',
  '— Pilih Mode Simulasi —': '— Choose Simulation Mode —',
  'Selesaikan misi pemulihan ekosistem sungai di 3 wilayah Jawa dengan tantangan lingkungan dinamis.':
    'Complete river ecosystem restoration missions across 3 regions of Java with dynamic environmental challenges.',
  'ONLINE': 'Online',
  'SULIT': 'Hard',
  'SANTAI': 'Relaxed',
  'Mode Petualangan': 'Adventure Mode',
  'Jelajah Bebas Klasik': 'Classic Free Roam',
  'Biomassa': 'Biomass',
  'Iklim': 'Climate',
  'Dinamis': 'Dynamic',
  '▶ Mulai Petualangan': '▶ Start Adventure',
  'Jelajahi ekosistem secara bebas tanpa objektif. Kreasi sebebasnya seperti sandbox.':
    'Explore the ecosystem freely without objectives. Create as freely as in a sandbox.',
  'Manual': 'Manual',
  'Bebas': 'Free',
  '🔒 Segera Hadir': '🔒 Coming Soon',
  'Selamatkan ekosistem sungai Jawa 🌱': "Save Java's river ecosystems 🌱",
  '⚙️ Pengaturan': '⚙️ Settings',
  '❓ Tutorial': '❓ Tutorial',
  'Beranda': 'Home',
  'Navigasi halaman': 'Page navigation',
  'Bermain': 'Play',

  // Adventure progress steps
  'Pengantar': 'Briefing',
  '★ Lanjut di sini': '★ Continue here',
  'LANJUTKAN': 'CONTINUE',
  'BUKA': 'OPEN',
  'Daftar Misi': 'Mission List',
  'Level aktif: {level}': 'Active level: {level}',

  // Region
  'Pilih wilayah untuk memulai misi': 'Choose a region to start a mission',
  'Wilayah {number}': 'Region {number}',
  '✓ SELESAI': '✓ COMPLETE',
  '{completed}/{total} misi': '{completed}/{total} missions',
  '▶ Lanjutkan': '▶ Continue',
  '▶ Mulai': '▶ Start',
  'Selesaikan semua misi di {region} untuk membuka {next}. Kumpulkan XP sebanyak mungkin!':
    'Complete every mission in {region} to unlock {next}. Earn as much XP as you can!',

  // Mission list
  'Pilih level misi untuk dimulai': 'Choose a mission level to start',
  'Poin Riset': 'Research Points',
  'poin': 'pts',
  'Penyelesaian': 'Completion',
  'untuk menyimpan progres dan membuka level berikutnya secara otomatis.':
    'to save progress and unlock the next level automatically.',
  'Mode tamu — progres tidak disimpan.':
    'Guest mode — progress is not saved.',
  'Masuk agar progres tersimpan.':
    'Sign in to keep your progress.',

  // Briefing
  'Latar Belakang': 'Background',
  'Objektif Misi': 'Mission Objectives',
  'Hadiah': 'Rewards',
  'Tingkat Kesulitan': 'Difficulty',
  'Tingkat kesulitan': 'Difficulty level',
  'Mode {label}': '{label} Mode',
  '☁️ Polusi': '☁️ Pollution',
  '🦋 Bio': '🦋 Bio',
  '💧 Air': '💧 Water',
  '🐟 Ikan': '🐟 Fish',
  '🌳 Pohon': '🌳 Trees',
  '🚁 Drone': '🚁 Drone',
  '💰 Kredit': '💰 Credits',
  '⚡ Energi': '⚡ Energy',
  'Kesulitan hanya memengaruhi kondisi awal dan sumber daya. Objektif dan hadiah tetap sama.':
    'Difficulty only affects the starting conditions and resources. Objectives and rewards stay the same.',
  '▶ Mulai Simulasi': '▶ Start Simulation',
  'Cara Bermain': 'How to Play',
  'Pilih aksi di panel bawah. Setiap aksi memakai kredit atau energi.':
    'Choose an action in the bottom panel. Each action costs credits or energy.',
  'Capai semua objektif sebelum sumber daya habis untuk menang.':
    'Reach every objective before resources run out to win.',
  '❔ Panduan lengkap juga bisa dibuka kapan saja lewat tombol Panduan di dalam permainan.':
    '❔ The full guide can also be opened anytime with the Guide button in-game.',

  // Difficulty options
  'Mudah': 'Easy',
  'Ekosistem lebih sehat': 'Healthier ecosystem',
  'Mulai dengan air dan udara yang lebih bersih, populasi ikan lebih tinggi, serta kredit dan energi tambahan.':
    'Start with cleaner water and air, a larger fish population, and extra credits and energy.',
  'Normal': 'Normal',
  'Tantangan seimbang': 'Balanced challenge',
  'Kondisi awal standar. Sumber daya cukup untuk menyelesaikan misi dengan perencanaan yang baik.':
    'Standard starting conditions. With good planning, you have enough resources to complete the mission.',
  'Sulit': 'Hard',
  'Ekosistem kritis': 'Critical ecosystem',
  'Polusi lebih tinggi, ekosistem lebih rapuh, dan sumber daya lebih ketat. Setiap aksi harus direncanakan.':
    'Higher pollution, a more fragile ecosystem, and tighter resources. Every action must be planned.',

  // Gameplay
  'Misi direset. Sumber daya dan lingkungan dipulihkan.':
    'Mission reset. Resources and the environment have been restored.',
  'Koneksi gagal saat menyimpan progres. Coba lagi.':
    'Connection failed while saving progress. Try again.',
  'Gagal menyimpan progres. Coba lagi.': 'Failed to save progress. Try again.',
  'Batas penyelesaian misi tercapai. Tunggu sebentar sebelum menyelesaikan misi berikutnya.':
    'Mission completion limit reached. Wait a moment before completing the next mission.',
  'Progres misi tidak valid. Reset misi lalu selesaikan semua objektif sebelum menyimpan.':
    'Mission progress is invalid. Reset the mission and complete every objective before saving.',
  'Fungsi complete_mission belum tersedia. Jalankan migrasi Supabase.':
    'The complete_mission function is not available yet. Run the Supabase migration.',
  'Progres tidak dikembalikan oleh server.':
    'The server did not return mission progress.',
  'Aksi {label} tidak lagi diperlukan untuk objektif.':
    'The {label} action is no longer needed for the objectives.',
  'Sumber daya tidak cukup untuk {label} ({cost}).':
    'Not enough resources for {label} ({cost}).',
  '⏳ Memuat...': '⏳ Loading...',
  '⏳ Menyimpan...': '⏳ Saving...',
  '✓ Progres tersimpan!': '✓ Progress saved!',
  '⚠ Masuk untuk menyimpan progres': '⚠ Sign in to save progress',
  '⚠ Gagal menyimpan progres': '⚠ Failed to save progress',
  'Misi Selesai!': 'Mission Complete!',
  'Gagal menyimpan progres. Coba lagi atau reset misi.':
    'Failed to save progress. Try again or reset the mission.',
  'Level berikutnya': 'Next level',
  'Level {level} 🔓': 'Level {level} 🔓',
  '🔄 Coba Simpan Lagi': '🔄 Try Saving Again',
  'Reset Misi': 'Reset Mission',
  'Menu': 'Menu',
  'Misi Gagal': 'Mission Failed',
  'Sumber daya habis sebelum semua objektif tercapai. Reset misi untuk memulihkan sumber daya dan mencoba lagi.':
    'Resources ran out before every objective was completed. Reset the mission to restore resources and try again.',
  '🔄 Reset Misi': '🔄 Reset Mission',
  'Kembali ke Pengantar': 'Back to Briefing',
  'Keluar dari simulasi': 'Exit simulation',
  'Keluar dari Simulasi?': 'Exit Simulation?',
  'Progres misi yang belum selesai tidak akan disimpan.':
    'Unfinished mission progress will not be saved.',
  'Lanjut Bermain': 'Keep Playing',
  'Keluar ke Menu': 'Exit to Menu',
  'Keluar Aplikasi': 'Exit App',
  'Keluar dari Aplikasi?': 'Exit App?',
  'Aplikasi akan ditutup. Progres misi yang belum selesai tidak akan disimpan.':
    'The app will close. Unfinished mission progress will not be saved.',
  'Lingkungan': 'Environment',
  'Polusi': 'Pollution',
  'Bio': 'Bio',
  'Air': 'Water',
  'Ikan': 'Fish',
  'Sumber Daya': 'Resources',
  'Objektif': 'Objectives',
  'Log': 'Log',
  'Aksi': 'Actions',
  'Area hijau — cocok untuk pohon': 'Green area — suitable for trees',
  'Pohon teridentifikasi': 'Tree identified',
  'Area tercemar — perlu dibersihkan!': 'Polluted area — needs cleanup!',
  'Tanah kosong': 'Empty soil',
  'Tile {type}': 'Tile {type}',
  'Misi sudah berakhir': 'The mission has ended',
  'Target aksi ini sudah tercapai': 'This action target is already complete',
  'Sumber daya tidak cukup': 'Not enough resources',
  'Bersihkan': 'Clean Up',
  'Tanam': 'Plant',
  'Tanam Pohon': 'Plant Tree',
  'Scan Air': 'Scan Water',
  'Filter': 'Filter',
  'Drone': 'Drone',
  'Peta': 'Map',
  'Analisis': 'Analyze',
  'Base': 'Base',
  'Aksi: {label}': 'Action: {label}',
  'Sampah dibersihkan': 'Waste cleaned up',
  'Pohon ditanam ({count}/{target})': 'Tree planted ({count}/{target})',
  'Kualitas air: {quality}%': 'Water quality: {quality}%',
  'Drone diterbangkan ({count}/{target})': 'Drone deployed ({count}/{target})',
  'Filter terpasang — ikan mulai kembali': 'Filter installed — fish are returning',
  'Biodiversitas': 'Biodiversity',
  'Kualitas air': 'Water quality',
  'target': 'target',
  'Sungai': 'River',
  'Tanah': 'Soil',
  'Pohon': 'Trees',
  'Cemar': 'Polluted',
  'Panduan': 'Guide',
  'Panduan Misi': 'Mission Guide',
  'Buka panduan': 'Open guide',
  'Tutup panduan': 'Close guide',
  'Mengerti': 'Got it',
  'Cara Menang': 'How to Win',
  'Selesaikan semua objektif sebelum kredit atau energi habis.':
    'Complete every objective before credits or energy run out.',
  'Capai semua objektif untuk menyelesaikan misi.':
    'Reach every objective to complete the mission.',
  'Aksi & Efek': 'Actions & Effects',
  'Legenda Peta': 'Map Legend',
  'Ketuk peta untuk membaca kondisi tile.': 'Tap the map to inspect a tile.',
  'Tips Penjaga Sungai': 'Ranger Tips',
  'Prioritaskan aksi yang langsung mendekatkan objektif.':
    'Prioritize actions that directly advance an objective.',
  'Jika sumber daya habis, reset misi dan coba strategi lain.':
    'If resources run out, reset the mission and try another strategy.',
  'Objektif tercapai!': 'Objective complete!',
  '💡 Ketuk peta untuk membaca tile, lalu pilih aksi di bawah.':
    '💡 Tap the map to inspect a tile, then pick an action below.',
  'Peta ekosistem interaktif. Ketuk tile untuk melihat kondisinya.':
    'Interactive ecosystem map. Tap a tile to inspect its condition.',
  'Cek kualitas air': 'Check water quality',
  'Drone +1': 'Drone +1',
  'Buka info area': 'Open area info',
  'Analisis area': 'Analyze area',
  'Kembali ke basis': 'Return to base',

  // Leaderboard
  'Peringkat {rank}': 'Rank {rank}',
  'poin riset': 'research points',
  'Achievement': 'Achievement',
  '{missions} misi · {achievements} achievement · {regions} wilayah':
    '{missions} missions · {achievements} achievements · {regions} regions',
  'Peringkat pemain tunggal': 'Single-player ranking',
  'Peringkat peneliti berdasarkan total poin riset dari misi solo.':
    'Researcher ranking based on total research points from solo missions.',
  'Kamu bermain sebagai tamu': 'You are playing as a guest',
  'Masuk untuk menyimpan progres solo dan tampil di leaderboard.':
    'Sign in to save solo progress and appear on the leaderboard.',
  'Posisi kamu': 'Your position',
  'Peringkat Peneliti': 'Researcher Ranking',
  'Top 50 · diperbarui setelah misi selesai':
    'Top 50 · updated after a mission is completed',
  '↻ Segarkan': '↻ Refresh',
  'Leaderboard tidak tersedia': 'Leaderboard unavailable',
  'Leaderboard belum aktif di server. Terapkan migration leaderboard terlebih dahulu.':
    'The leaderboard is not active on the server yet. Apply the leaderboard migration first.',
  'Gagal memuat leaderboard. Periksa koneksi lalu coba lagi.':
    'Failed to load the leaderboard. Check your connection and try again.',
  'Belum ada peneliti di leaderboard': 'No researchers on the leaderboard yet',
  'Selesaikan misi pertamamu untuk membuka peringkat.':
    'Complete your first mission to open the ranking.',
  'Masuk untuk bergabung': 'Sign in to join',
  'Mulai misi': 'Start a mission',
  'Urutan: total poin riset, misi, pencapaian, lalu wilayah.':
    'Order: total research points, missions, achievements, then regions.',

  // Profile
  'Gagal memuat achievement. Coba muat ulang halaman.':
    'Failed to load achievements. Try reloading the page.',
  'Eco Researcher · VRASS': 'Eco Researcher · VRASS',
  'Status': 'Status',
  'Pencapaian': 'Achievement',
  'Progres Pencapaian': 'Achievement Progress',
  'Daftar Pencapaian': 'Achievement List',
  '✓ UNLOCK': '✓ UNLOCK',

  // Privacy policy
  'Kebijakan Privasi': 'Privacy Policy',
  'Terakhir diperbarui: Desember 2026': 'Last updated: December 2026',
  '1. Informasi yang Kami Kumpulkan': '1. Information We Collect',
  'VRASS mengumpulkan informasi berikut saat kamu menggunakan aplikasi:':
    'VRASS collects the following information when you use the app:',
  'Alamat email saat registrasi akun. Nama pengguna dibuat acak, bukan dari email atau nama asli':
    'Email address when registering an account. Usernames are generated at random, not from your email or real name',
  'Data progres permainan (misi selesai, poin riset, pencapaian), riwayat percobaan misi (aksi yang dipilih, hasil, dan lama bermain), jawaban kuis, dan tulisan refleksi, yang bisa dilihat guru kelas yang kamu ikuti':
    'Game progress data (completed missions, research points, achievements), mission attempt history (chosen actions, outcome, and play time), quiz answers, and written reflections, which the teacher of a class you join can see',
  'Preferensi pengaturan aplikasi (volume, bahasa, notifikasi)':
    'App settings preferences (volume, language, notifications)',
  '2. Cara Kami Menggunakan Informasi': '2. How We Use Information',
  'Informasi yang dikumpulkan digunakan untuk:':
    'The information collected is used to:',
  'Menyimpan dan mensinkronisasi progres permainan antar perangkat':
    'Save and sync game progress across devices',
  'Kami tidak menampilkan peringkat publik atau data akun kepada pengguna lain.':
    'We do not show public rankings or account data to other users.',
  'Meningkatkan pengalaman dan performa aplikasi':
    'Improve the app experience and performance',
  '3. Penyimpanan Data': '3. Data Storage',
  'Data pengguna disimpan secara aman menggunakan layanan Supabase dengan enkripsi standar industri. Kami tidak menjual atau membagikan data pribadi kamu kepada pihak ketiga.':
    'User data is stored securely using Supabase with industry-standard encryption. We do not sell or share your personal data with third parties.',
  '4. Hak Pengguna': '4. User Rights',
  'Kamu memiliki hak untuk:': 'You have the right to:',
  'Mengakses data pribadi yang kami simpan':
    'Access the personal data we store',
  'Menghapus akun dan seluruh data terkait lewat Pengaturan, atau memintanya lewat kontak di bawah':
    'Delete your account and all related data in Settings, or request it through the contact below',
  'Menggunakan aplikasi tanpa membuat akun (mode tamu)':
    'Use the app without creating an account (guest mode)',
  '5. Kebijakan Anak-Anak': "5. Children's Policy",
  'VRASS ditujukan untuk pelajar usia 11–16 tahun. Anak hanya boleh membuat akun dengan izin orang tua, wali, atau guru. Tanpa akun, aplikasi tetap bisa dipakai sebagai tamu. Orang tua atau wali dapat meminta penghapusan data anak lewat kontak di bawah.':
    'VRASS is intended for students aged 11–16. Children may only create an account with permission from a parent, guardian, or teacher. The app can still be used as a guest without an account. Parents or guardians can request deletion of a child\'s data through the contact below.',
  '6. Kontak': '6. Contact',
  'Jika ada pertanyaan mengenai kebijakan privasi ini, hubungi kami di:':
    'If you have questions about this privacy policy, contact us at:',
  '© 2026 VRASS — Virtual River Awareness Simulation System':
    '© 2026 VRASS — Virtual River Awareness Simulation System',

  // Auth
  'Buat akun baru': 'Create a new account',
  'Masuk untuk melanjutkan': 'Sign in to continue',
  'Email': 'Email',
  'kamu@email.com': 'you@email.com',
  'Password': 'Password',
  'Lupa password?': 'Forgot password?',
  '🌱 Buat Akun': '🌱 Create Account',
  '▶ Masuk': '▶ Sign In',
  'Sudah punya akun?': 'Already have an account?',
  'Belum punya akun?': "Don't have an account?",
  'Akun dibuat. Cek email kamu dan klik tautan konfirmasi untuk mulai bermain.':
    'Account created. Check your email and click the confirmation link to start playing.',
  'Terjadi kesalahan. Coba lagi.': 'Something went wrong. Try again.',
  'Pulihkan akses ke akunmu': 'Recover access to your account',
  'Masukkan kode verifikasi': 'Enter the verification code',
  '1 Email': '1 Email',
  '2 Kode': '2 Code',
  '3 Password': '3 Password',
  'Email akun': 'Account email',
  '✉️ Kirim Kode Verifikasi': '✉️ Send Verification Code',
  '⏳ Mengirim...': '⏳ Sending...',
  'Kode dikirim ke': 'Code sent to',
  'Ubah email': 'Change email',
  'Kode 6 digit': '6-digit code',
  '🔐 Verifikasi Kode': '🔐 Verify Code',
  '⏳ Memverifikasi...': '⏳ Verifying...',
  'Kirim ulang dalam {seconds} detik': 'Resend in {seconds} seconds',
  'Kirim ulang kode': 'Resend code',
  'Buat password baru untuk akunmu': 'Create a new password for your account',
  'Password baru': 'New password',
  'Minimal 6 karakter': 'At least 6 characters',
  'Konfirmasi password': 'Confirm password',
  'Ulangi password baru': 'Repeat the new password',
  'Tampilkan password': 'Show password',
  '🔐 Simpan Password Baru': '🔐 Save New Password',
  'Password minimal 6 karakter.': 'Password must be at least 6 characters.',
  'Konfirmasi password tidak cocok.': 'Password confirmation does not match.',
  'Password berhasil diperbarui. Mengalihkan ke halaman masuk...':
    'Password updated. Redirecting to the sign-in page...',
  'Kode tidak valid atau sudah kedaluwarsa. Coba kirim ulang kode.':
    'The code is invalid or has expired. Try resending the code.',
  'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.':
    'Too many attempts. Wait a moment and try again.',
  'Sesi reset sudah tidak valid. Minta kode verifikasi baru.':
    'The reset session is no longer valid. Request a new verification code.',
  'Password baru harus berbeda dari password lama.':
    'The new password must be different from the old password.',
  'Password terlalu lemah atau terlalu pendek.':
    'The password is too weak or too short.',
  'Password tidak memenuhi syarat.': 'The password does not meet the requirements.',
  'Masukkan kode verifikasi 6 digit dari email.':
    'Enter the 6-digit verification code from your email.',
  'Kode baru telah dikirim ke {email}.': 'A new code was sent to {email}.',
  'Kode verifikasi 6 digit telah dikirim ke {email}. Cek inbox dan folder spam.':
    'A 6-digit verification code was sent to {email}. Check your inbox and spam folder.',

  // Auth route messages and error boundaries
  'Konfirmasi email gagal atau tautan sudah kedaluwarsa. Coba masuk lagi atau kirim ulang email konfirmasi.':
    'Email confirmation failed or the link has expired. Try signing in again or resend the confirmation email.',
  'Password berhasil diperbarui. Masuk dengan password baru.':
    'Password updated successfully. Sign in with your new password.',
  'Terjadi kesalahan autentikasi.': 'An authentication error occurred.',
  'Halaman masuk gagal dimuat': 'Sign-in page failed to load',
  'Terjadi kesalahan saat memuat form masuk. Coba lagi atau kembali ke beranda.':
    'An error occurred while loading the sign-in form. Try again or return to the home page.',
  'Halaman pemulihan gagal dimuat': 'Recovery page failed to load',
  'Terjadi kesalahan saat memuat form pemulihan password. Coba lagi atau kembali ke halaman masuk.':
    'An error occurred while loading the password recovery form. Try again or return to the sign-in page.',
  'Tautan atau kode reset tidak valid atau sudah kedaluwarsa. Minta kode baru.':
    'The reset link or code is invalid or has expired. Request a new code.',
  'Sesi reset tidak ditemukan. Masukkan email dan minta kode verifikasi baru.':
    'The reset session was not found. Enter your email and request a new verification code.',
  'Halaman reset password gagal dimuat': 'Reset password page failed to load',
  'Terjadi kesalahan saat memuat form password baru. Coba lagi atau minta kode verifikasi baru.':
    'An error occurred while loading the new password form. Try again or request a new verification code.',
  'Halaman autentikasi gagal dimuat': 'Authentication page failed to load',
  'Terjadi kesalahan saat memuat halaman masuk atau pemulihan password. Coba lagi, atau kembali ke halaman masuk.':
    'An error occurred while loading the sign-in or password recovery page. Try again, or return to the sign-in page.',
  'Tautan reset harus dibuka di browser yang sama dengan saat meminta reset. Minta kode baru dari browser ini, atau gunakan kode 6 digit.':
    'The reset link must be opened in the same browser used to request the reset. Request a new code from this browser, or use the 6-digit code.',
  'Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan atau kode baru.':
    'The reset link is invalid or has expired. Request a new link or code.',
  'Tautan reset tidak memuat token yang valid. Minta tautan atau kode baru.':
    'The reset link does not contain a valid token. Request a new link or code.',
  'Terjadi kesalahan saat memproses tautan reset. Coba lagi.':
    'An error occurred while processing the reset link. Try again.',
  'Memverifikasi tautan reset...': 'Verifying reset link...',
  'Mohon tunggu sebentar.': 'Please wait a moment.',
  'Tautan reset tidak dapat digunakan': 'The reset link cannot be used',
  'Tautan reset gagal diproses': 'Reset link failed to process',
  'Terjadi kesalahan saat memproses tautan reset. Minta kode verifikasi baru atau kembali ke halaman masuk.':
    'An error occurred while processing the reset link. Request a new verification code or return to the sign-in page.',

  // Error fallback
  'Terjadi kesalahan': 'Something went wrong',
  'Terjadi kesalahan — VRASS': 'Something went wrong — VRASS',
  'Halaman gagal dimuat': 'Page failed to load',
  'Terjadi kesalahan saat memuat halaman autentikasi. Coba lagi atau kembali ke halaman masuk.':
    'An error occurred while loading the authentication page. Try again or return to the sign-in page.',
  'Halaman gagal dimuat karena kesalahan yang tidak terduga. Coba muat ulang halaman atau kembali ke beranda.':
    'The page failed to load due to an unexpected error. Try reloading the page or return to the home page.',
  'Kode kesalahan: {digest}': 'Error code: {digest}',
  '🔄 Coba Lagi': '🔄 Try Again',
  'Aplikasi gagal dimuat. Coba lagi, atau kembali ke beranda.':
    'The app failed to load. Try again, or return to the home page.',

  // Sound
  'Aktifkan suara & musik': 'Enable sound & music',
  'Matikan suara & musik': 'Mute sound & music',
  'PENCAPAIAN TERBUKA': 'ACHIEVEMENT UNLOCKED',

  // Settings
  'Atur tampilan, audio, bahasa, dan notifikasi':
    'Manage appearance, audio, language, and notifications',
  'Tampilan': 'Appearance',
  'Pilih tema gelap atau terang untuk antarmuka.':
    'Choose a dark or light theme for the interface.',
  'Gelap': 'Dark',
  'Terang': 'Light',
  'Audio': 'Audio',
  'Volume berlaku untuk efek suara dan ambience permainan.':
    'Volume applies to sound effects and gameplay ambience.',
  'Volume': 'Volume',
  'Bisukan semua suara': 'Mute all sound',
  'Aktifkan suara': 'Enable sound',
  'Uji suara': 'Test sound',
  'Suara sedang dibisukan.': 'Sound is currently muted.',
  'Bahasa': 'Language',
  'Preferensi bahasa disimpan di perangkat ini dan diterapkan ke seluruh aplikasi.':
    'The language preference is saved on this device and applied throughout the app.',
  'Bahasa Indonesia': 'Bahasa Indonesia',
  'English': 'English',
  'Notifikasi': 'Notifications',
  'Tampilkan notifikasi pencapaian saat misi selesai.':
    'Show achievement notifications when a mission is completed.',
  'Tampilkan notifikasi uji': 'Show test notification',
  'Notifikasi pengaturan': 'Settings notification',
  'Preferensi notifikasi tersimpan di perangkat ini.':
    'Notification preferences are saved on this device.',
  'Perubahan tersimpan otomatis di perangkat ini.':
    'Changes are saved automatically on this device.',

  // Onboarding
  'Pilih Mode Petualangan': 'Choose Adventure Mode',
  'Klik kartu Mode Petualangan di halaman utama untuk memulai petualangan. Selesaikan misi di 3 wilayah: Bandung, Semarang, dan Surabaya.':
    'Click the Adventure Mode card on the home page to begin. Complete missions in 3 regions: Bandung, Semarang, and Surabaya.',
  'Setiap wilayah punya tantangan unik. Mulai dari Bandung — selesaikan semua level untuk membuka wilayah berikutnya.':
    'Each region has a unique challenge. Start in Bandung — complete every level to unlock the next region.',
  '🔒 Wilayah terkunci akan terbuka saat kamu menyelesaikan region sebelumnya.':
    '🔒 Locked regions open when you complete the previous region.',
  '⚠️ Bar merah = kondisi kritis, segera ambil tindakan!':
    '⚠️ Red bar = critical condition, take action immediately!',
  'Peta menunjukkan kondisi area secara visual. Area coklat = tercemar, biru = sungai bersih, hijau = vegetasi sehat. Sentuh tile untuk info lebih lanjut.':
    'The map shows the area visually. Brown = polluted, blue = clean river, green = healthy vegetation. Tap a tile for more information.',
  '🌊 Semakin biru peta, semakin bersih ekosistemmu!':
    '🌊 The bluer the map, the cleaner your ecosystem!',
  'Gunakan aksi untuk memulihkan ekosistem:\n🗑️ Bersihkan — kurangi polusi\n🌱 Tanam Pohon — tambah biodiversitas\n💧 Filter — jernihkan air & kembalikan ikan\n🚁 Drone — kirim drone survei':
    'Use actions to restore the ecosystem:\n🗑️ Clean Up — reduce pollution\n🌱 Plant Tree — increase biodiversity\n💧 Filter — clean the water & bring fish back\n🚁 Drone — send a survey drone',
  '💰 Setiap aksi butuh Kredit atau Energi. Kelola dengan bijak!':
    '💰 Every action costs Credits or Energy. Manage them wisely!',
  'Bandung': 'Bandung',
  'Semarang': 'Semarang',
  'Surabaya': 'Surabaya',
  'Kurangi polusi ≤20%': 'Reduce pollution ≤20%',
  'Pulihkan populasi ikan ≥60%': 'Restore fish population ≥60%',
  'Tanam 50 pohon': 'Plant 50 trees',
  '🔵 Air': '🔵 Water',
  '🟢 Hijau': '🟢 Green',
  '🟤 Cemar': '🟤 Polluted',
  'Lewati': 'Skip',

  // Metadata
  'Adventure game simulasi ekosistem sungai. Selesaikan misi pemulihan lingkungan di 3 wilayah Jawa.':
    'River ecosystem simulation adventure game. Complete environmental restoration missions across 3 regions of Java.',
  'Kebijakan Privasi — VRASS': 'Privacy Policy — VRASS',
  'Privacy Policy for VRASS River Awareness Simulation System':
    'Privacy Policy for VRASS River Awareness Simulation System',

  // Flood monitor (simulated demo)
  '🌊 Pantau Banjir': '🌊 Flood Monitor',
  'Pantau Banjir': 'Flood Monitor',
  'Pantau Banjir Hulu-Hilir': 'Upstream-Downstream Flood Monitor',
  'Lihat bagaimana kenaikan air di hulu merambat ke hilir dan kapan sekolah serta komunitas perlu bersiap.':
    'See how a rise in water upstream travels downstream and when schools and communities need to get ready.',
  'DATA SIMULASI': 'SIMULATED DATA',
  'Angka, jeda, dan ambang peringatan pada demo ini hanya contoh, bukan data sungai sebenarnya.':
    'The numbers, delays, and warning thresholds in this demo are examples, not real river data.',
  'Peringatan untuk sekolah dan komunitas hilir':
    'Alert for downstream schools and communities',
  'Berdasarkan pembacaan hilir': 'Based on the downstream reading',
  'Waspada': 'Watch',
  'Siaga': 'Prepare',
  'Awas': 'Danger',
  'Kondisi sungai aman. Tidak ada tindakan khusus.':
    'The river is safe. No special action is needed.',
  'Muka air mulai naik. Pantau informasi terbaru dan siapkan tas darurat.':
    'The water level is starting to rise. Follow the latest information and prepare an emergency bag.',
  'Bersiap mengungsi. Pindahkan barang penting ke tempat tinggi dan siapkan pendamping bagi lansia dan penyandang disabilitas.':
    'Get ready to evacuate. Move valuables to higher ground and arrange helpers for older people and people with disabilities.',
  'Segera menuju titik evakuasi. Dahulukan lansia, anak-anak, dan penyandang disabilitas.':
    'Head to the evacuation point now. Help older people, children, and people with disabilities first.',
  'Ini simulasi untuk pembelajaran. VRASS meneruskan peringatan resmi dan tidak menerbitkan peringatan resmi.':
    'This is a simulation for learning. VRASS relays official warnings and does not issue them.',
  'Kontrol simulasi': 'Simulation controls',
  'Skenario': 'Scenario',
  'Hujan di hulu': 'Rain upstream',
  'Banjir besar': 'Major flood',
  'Gerimis ringan di hulu. Sungai tetap aman.':
    'Light drizzle upstream. The river stays safe.',
  'Hujan deras 2 jam di hulu. Hilir naik hingga Waspada.':
    'Two hours of heavy rain upstream. Downstream rises to Watch.',
  'Hujan sangat deras berkepanjangan. Hilir mencapai Awas.':
    'Prolonged very heavy rain. Downstream reaches Danger.',
  '⏸ Jeda': '⏸ Pause',
  '▶ Lanjut': '▶ Resume',
  '↺ Ulang': '↺ Restart',
  'Kecepatan': 'Speed',
  'Kemajuan skenario': 'Scenario progress',
  'Skenario selesai. Pilih Ulang atau skenario lain.':
    'Scenario finished. Choose Restart or another scenario.',
  'Waktu simulasi: {elapsed} dari {total}': 'Simulated time: {elapsed} of {total}',
  '📳 Getaran aktif': '📳 Vibration on',
  '📳 Getaran nonaktif': '📳 Vibration off',
  'Uji getaran': 'Test vibration',
  'Suara mengikuti pengaturan volume.': 'Sound follows the volume setting.',
  'Pembacaan terbaru tiap simpul': 'Latest reading of each node',
  'Simpul': 'Node',
  'Tinggi muka air (cm)': 'Water level (cm)',
  'Curah hujan (mm/jam)': 'Rainfall (mm/h)',
  'Simpul Hulu': 'Upstream Node',
  'Simpul Tengah': 'Midstream Node',
  'Simpul Hilir': 'Downstream Node',
  'Majalaya': 'Majalaya',
  'Sapan': 'Sapan',
  'Dayeuhkolot': 'Dayeuhkolot',
  'Sungai Citarum, Bandung Raya': 'Citarum River, Greater Bandung',
  'Prakiraan simpul hilir': 'Downstream forecast',
  'Model demo': 'Demo model',
  'Belum ada kenaikan berarti di hulu. Tidak ada kiriman air yang perlu diwaspadai.':
    'No significant rise upstream yet. No incoming water to watch for.',
  'Kenaikan dari hulu diperkirakan tiba di hilir dalam':
    'The rise from upstream is expected to reach downstream in',
  'Puncak di hilir (perkiraan)': 'Downstream peak (estimate)',
  'Level yang diperkirakan': 'Expected level',
  'Tren di hulu': 'Upstream trend',
  'Tinggi di hulu': 'Upstream level',
  'Naik': 'Rising',
  'Turun': 'Falling',
  'Stabil': 'Steady',
  'jam': 'h',
  'Kenaikan dari hulu sudah tiba di hilir. Ikuti pembacaan simpul hilir.':
    'The rise from upstream has reached downstream. Follow the downstream reading.',
  'Prakiraan memakai model jeda sederhana. Model terlatih menyusul setelah ada data sensor nyata.':
    'The forecast uses a simple lag model. A trained model comes once real sensor data exists.',
  'Aliran sungai dari hulu ke hilir': 'River flow from upstream to downstream',
  'Hulu → Hilir': 'Upstream → Downstream',
  'Diagram tinggi muka air tiga simpul sungai':
    'Diagram of the water level at three river nodes',
  'Jeda ±{duration}': 'Delay ±{duration}',
  '{minutes} menit': '{minutes} min',
  '{hours} jam': '{hours} h',
  '{hours} jam {minutes} menit': '{hours} h {minutes} min',
  'Tren tinggi muka air': 'Water level trend',
  'Garis putus-putus berwarna menandai ambang peringatan simpul hilir.':
    'Coloured dashed lines mark the downstream warning thresholds.',
  'Grafik tinggi muka air tiga simpul sepanjang skenario':
    'Chart of the water level at three nodes across the scenario',
  'Pos pengamatan': 'Observation posts',
  'Pos': 'Post',
  'Tinggi muka air': 'Water level',
  'Tinggi': 'Level',
  'Hujan': 'Rain',
  'Tidak hujan': 'No rain',
  'Diperbarui: {time} (waktu simulasi)': 'Updated: {time} (simulated time)',
  'Papan peringatan (simulasi)': 'Warning board (simulated)',
  'Tampilan LED': 'LED display',
  'STATUS SUNGAI HILIR': 'DOWNSTREAM RIVER STATUS',
  'Riwayat peringatan': 'Alert history',
  'Belum ada perubahan status. Semua pos masih Normal.':
    'No status changes yet. All posts are still Normal.',
  'Sumber data': 'Data source',
  'Simulasi': 'Simulation',
  'Data resmi': 'Official data',
  'DATA RESMI': 'OFFICIAL DATA',
  'Sumber: BBWS Citarum. Diperbarui {time} WIB.':
    'Source: Citarum River Basin Agency (BBWS). Updated {time} WIB.',
  'Sumber: BBWS Citarum.':
    'Source: Citarum River Basin Agency (BBWS).',
  'Status resmi Pos Dayeuhkolot': 'Official status of Dayeuhkolot post',
  'Memuat data resmi…': 'Loading official data…',
  'Sumber data resmi belum dihubungkan': 'The official data source is not connected yet',
  'Data resmi belum diperbarui': 'Official data has not been updated',
  'Data resmi tidak dapat diambil': 'Official data could not be retrieved',
  'Mode ini butuh API atau izin dari BBWS Citarum. Sementara itu gunakan mode Simulasi.':
    'This mode needs an API or permission from the Citarum River Basin Agency. Use Simulation mode for now.',
  'Jangan anggap sungai aman karena data tidak tampil. Pantau ffws-bbwscitarum.id atau hubungi 112.':
    'Do not assume the river is safe because no data is shown. Check ffws-bbwscitarum.id or call 112.',
  'VRASS meneruskan peringatan resmi dan tidak menerbitkan peringatan resmi.':
    'VRASS relays official warnings and does not issue them.',
  'Data terakhir: {time} (tidak terbarui)': 'Last data: {time} (not updated)',
  'Diperbarui: {time}': 'Updated: {time}',
  'Tidak tersedia': 'Not available',
  'Pos Majalaya': 'Majalaya Post',
  'Majalaya (hulu)': 'Majalaya (upstream)',
  'Pos Sapan': 'Sapan Post',
  'Sapan (tengah)': 'Sapan (midstream)',
  'Pos Dayeuhkolot': 'Dayeuhkolot Post',
  'Dayeuhkolot (hilir)': 'Dayeuhkolot (downstream)',
  'Curah hujan sekitar pos': 'Rainfall around the posts',
  'Data hujan belum dihubungkan. Server butuh kunci WeatherAPI.':
    'Rain data is not connected yet. The server needs a WeatherAPI key.',
  'Memuat data hujan…': 'Loading rain data…',
  'Data hujan tidak dapat diambil.': 'Rain data could not be retrieved.',
  'Lokasi': 'Location',
  'Sekarang': 'Now',
  '{hours} jam ke depan': 'Next {hours} hours',
  'hingga {mm} mm/jam': 'up to {mm} mm/h',
  'peluang hujan {chance}%': '{chance}% chance of rain',
  'Pembaruan terakhir gagal. Data di atas dari {time} WIB.':
    'The last update failed. The data above is from {time} WIB.',
  'Diperbarui {time} WIB.': 'Updated {time} WIB.',
  'Ini perkiraan layanan cuaca untuk titik sekitar pos, bukan alat ukur hujan resmi, dan bukan peringatan banjir.':
    'This is a weather service estimate for a point near the post, not an official rain gauge and not a flood warning.',
  'Data cuaca oleh WeatherAPI.com': 'Weather data by WeatherAPI.com',
  'Hujan (simulasi)': 'Rain (simulated)',
  'Grafik tren, geser ke samping untuk melihat seluruhnya':
    'Trend chart, scroll sideways to see all of it',
  'Hujan di sini bagian dari skenario simulasi, bukan pengukuran. Awan hujan bergerak dari hulu ke hilir dengan jeda sekitar 1 jam ke Sapan dan 2 jam ke Dayeuhkolot, dan hujan bisa berhenti padahal air masih naik menuju hilir. Hujan nyata ada di panel Curah hujan sekitar pos.':
    'The rain here is part of the simulated scenario, not a measurement. Rain clouds move from upstream to downstream with a delay of about 1 hour to Sapan and 2 hours to Dayeuhkolot, and the rain can stop while the water is still rising toward downstream. Real rain is in the Rainfall around the posts panel.',
  'Skenario "{name}" sudah dipilih tetapi belum berjalan. Hujan dan kenaikan air baru muncul setelah simulasi dimulai.':
    'Scenario "{name}" is selected but not running. Rain and rising water only appear once the simulation starts.',
  '▶ Mulai skenario ini': '▶ Start this scenario',

  // Child privacy and account deletion
  'Peringkat publik ditutup untuk melindungi data siswa. Peringkat per kelas akan menyusul.':
    'The public ranking is closed to protect student data. Class rankings will come later.',
  'HAPUS': 'DELETE',
  'Batal': 'Cancel',
  'Hapus akun': 'Delete account',
  'Hapus akun saya': 'Delete my account',
  'Beri Masukan — VRASS': 'Give Feedback — VRASS',
  '💬 Beri Masukan': '💬 Give Feedback',
  'Ini versi uji coba. Tiga ketukan saja, tanpa nama.': 'This is a test version. Just three taps, no name.',
  'Apakah mudah dimengerti?': 'Was it easy to understand?',
  'Apakah seru?': 'Was it fun?',
  'Bingung': 'Confused',
  'Lumayan': 'Okay',
  'Bosan': 'Boring',
  'Biasa': 'So-so',
  'Seru': 'Fun',
  'Apa yang membingungkan atau ingin diubah? (boleh kosong)': 'What was confusing or should change? (optional)',
  'Jangan tulis nama, nomor telepon, atau nama sekolah.': 'Do not write names, phone numbers, or school names.',
  'Belum terkirim. Periksa internet, lalu coba lagi.': 'Not sent yet. Check your internet, then try again.',
  'Kirim masukan': 'Send feedback',
  'Halaman tidak ditemukan': 'Page not found',
  'Alamatnya salah, atau halaman ini belum ada.': 'The address is wrong, or this page does not exist yet.',
  'Ke Beranda': 'Go to Home',
  'Tutup': 'Close',
  'Mengirim...': 'Sending...',
  '🎉 Terima kasih! Masukanmu sudah terkirim.': '🎉 Thank you! Your feedback was sent.',
  'Masukan aplikasi yang kamu kirim sendiri: peranmu, dua penilaian, dan komentar. Disimpan tanpa akun atau nama': 'App feedback you choose to send: your role, two ratings, and a comment. Stored without an account or name',
  'Hapus permanen': 'Delete permanently',
  'Menghapus…': 'Deleting…',
  'Akun, progres misi, poin riset, dan pencapaian dihapus permanen dan tidak bisa dikembalikan.':
    'Your account, mission progress, research points, and achievements are deleted permanently and cannot be restored.',
  'Ketik {word} untuk konfirmasi': 'Type {word} to confirm',
  'Akun belum terhapus. Periksa koneksi lalu coba lagi.':
    'The account was not deleted. Check your connection and try again.',

  // Teacher area
  'Area guru': 'Teacher area',
  'Pengelolaan kelas akan tersedia di tahap berikutnya.': 'Class management will arrive in a later stage.',
  'Segera hadir': 'Coming soon',
  'Misi sedang disiapkan': 'Missions are being prepared',
  'Misi lainnya segera hadir.': 'More missions are coming soon.',
  'Saat ini misi tersedia di {region}. Wilayah lain segera hadir.': 'Missions are currently available in {region}. Other regions are coming soon.',
  'Jawa Barat': 'West Java',
  'Pilih cara masuk': 'Choose how to sign in',
  'Saya siswa': 'I am a student',
  'Kode kelas dan PIN': 'Class code and PIN',
  'Saya guru': 'I am a teacher',
  'atau punya akun email': 'or I have an email account',
  'Keluar main': 'Exit',
  'Hilir sekarang: {level}. Perkiraan tiba dalam {duration}.': 'Downstream now: {level}. Expected in {duration}.',
  'Hilir sekarang: {level}. Perkiraan tiba sebentar lagi.': 'Downstream now: {level}. Expected very soon.',
  'Diperkirakan {level}': '{level} expected',
  'PRAKIRAAN HILIR': 'DOWNSTREAM FORECAST',
  'Misi dimulai. Ikuti petunjuk langkah berikutnya.': 'Mission started. Follow the next-step hint.',
  'Kredit tersisa {credits}. Yang belum tercapai:': 'Credits left: {credits}. Not reached yet:',
  'Filter mahal dan tidak mengurangi polusi. Angkat sampahnya lebih dulu.': 'Filters are expensive and do not reduce pollution. Remove the waste first.',
  'Coba lagi dan ikuti petunjuk langkah berikutnya.': 'Try again and follow the next-step hint.',
  '✓ Semua masalah teratasi': '✓ All problems solved',
  '👉 Langkah berikutnya: tekan {action}': '👉 Next step: press {action}',
  'Polusi -15%, ikan +9%': 'Pollution -15%, fish +9%',
  'Pohon +10, bio +10%': 'Trees +10, bio +10%',
  'Air +16%, ikan +12%': 'Water +16%, fish +12%',
  'Bersihkan sampah dulu: lebih murah daripada Filter.': 'Clean up waste first: it is cheaper than a filter.',
  'Mulai dari sini': 'Start here',
  'Tombol ini membawamu ke misi. Kamu bisa langsung main.': 'This button takes you to a mission. You can play right away.',
  'Belajar arti peringatan banjir lewat simulasi.': 'Learn what flood warnings mean through a simulation.',
  'Siswa masuk dengan kode kelas. Guru memakai akun guru. Warga tidak perlu daftar.': 'Students sign in with a class code. Teachers use a teacher account. Residents need no account.',
  'Mode lain': 'Other modes',
  'Pilih wilayah dan misi lain di sini.': 'Choose other regions and missions here.',
  'Cara bermain': 'How to play',
  '1. Selidiki lokasi di peta.': '1. Investigate places on the map.',
  '2. Pilih tindakan. Dananya terbatas.': '2. Choose actions. Your funds are limited.',
  '3. Lihat akibatnya, lalu perbaiki rencanamu.': '3. See what happens, then improve your plan.',
  'BPBD Kota Bandung': 'Bandung City Disaster Management Agency (BPBD)',
  'Pihak terkait Sungai Cikapundung (Dago)': 'Who looks after the Cikapundung River (Dago)',
  'Cikapundung mengalir melewati Dago lalu bermuara ke Citarum. Daftar ini untuk informasi saja: mereka bukan mitra VRASS.': 'The Cikapundung flows through Dago and into the Citarum. This list is information only: none of them are VRASS partners.',
  'Balai pemerintah pusat yang mengelola sungai dan memantau tinggi air, termasuk pos di Teras Cikapundung.': 'Central government river office that manages the river and monitors water levels, including a post at Teras Cikapundung.',
  'Satuan tugas yang membersihkan dan memulihkan sungai di daerah aliran Citarum.': 'Task force that cleans and restores rivers in the Citarum basin.',
  "Badan penanggulangan bencana kota.": "The city's disaster management agency.",
  'Pengelola kawasan hutan di Dago, bagian hulu aliran.': 'Manages the forest park in Dago, upstream on the river.',
  'Kelurahan Dago, Kecamatan Coblong': 'Dago Urban Village, Coblong District',
  'Pemerintah setempat bagi warga di bantaran sungai.': 'Local government for riverside residents.',
  'Komunitas Cika-Cika': 'Cika-Cika community',
  'Komunitas warga Dago yang menjaga bantaran dan mengajak sekolah belajar di sungai.': 'Dago residents who look after the riverbank and bring schools to learn at the river.',
  'Bugasil (Ibu-ibu Gang Siliwangi)': 'Bugasil (women of Gang Siliwangi)',
  'Kelompok warga yang rutin membersihkan sungai.': 'A residents’ group that cleans the river regularly.',
  'Sekolah, siswa, dan warga bantaran': 'Schools, students and riverside residents',
  'Mengamati sungai, tidak membuang sampah, dan mengikuti peringatan resmi.': 'Watch the river, do not litter, and follow official warnings.',
}

export function translate(
  language: Language,
  source: string,
  vars?: TranslationVars
): string {
  const template = language === 'en' ? EN[source] ?? source : source
  if (!vars) return template

  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key)
      ? String(vars[key])
      : `{${key}}`
  )
}

export function createTranslator(language: Language): Translator {
  return (source, vars) => translate(language, source, vars)
}

export function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(language === 'id' ? 'id-ID' : 'en-US').format(value)
}

export function formatDate(value: string | number | Date, language: Language): string {
  return new Date(value).toLocaleDateString(
    language === 'id' ? 'id-ID' : 'en-US'
  )
}
