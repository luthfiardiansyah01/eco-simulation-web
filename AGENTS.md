<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Catatan untuk agent (proyek VRASS)

### Perintah
- `npm run dev` — server pengembangan
- `npx tsc --noEmit` dan `npm run lint` — harus bersih sebelum commit
- `npm test` — unit test (Vitest)
- `npm run test:e2e` — e2e (Playwright); `npx playwright test e2e/flood.spec.ts` untuk modul banjir
- Di Windows PowerShell pakai `npm.cmd` bila muncul error execution policy.

### Struktur
- `src/lib/flood/` — logika Pantau Banjir: `simulator`, `forecast`, `alerts`, `config`, `types`; `live/` (relay data resmi), `rain/` (WeatherAPI)
- `src/components/flood/` — UI: `FloodMonitor` (mode Simulasi / Data resmi), `SimulationView`, `LiveView`, `RainPanel`
- `src/app/api/flood/live|rain/route.ts` — relay sisi server; kunci API hanya di server
- `src/lib/i18n.ts` — teks Indonesia + peta EN; hindari kunci duplikat
- `src/test/` (unit) dan `e2e/` (Playwright)

### Aturan
- Jangan push ke `main`; kerja di cabang baru dan buka PR. Pengguna yang merge.
- Jangan commit rahasia. `WEATHERAPI_KEY`, `FLOOD_LIVE_URL`, `FLOOD_LIVE_TOKEN` hanya di env Vercel / `.env.local`.
- Route handler hanya boleh mengekspor nama yang valid (`GET`, `dynamic`, dst.).
- Data kosong, basi, atau gagal ditampilkan "tidak tersedia", tidak pernah "normal".
- Label "DATA SIMULASI" harus tetap ada di mode simulasi.
- VRASS meneruskan peringatan resmi dan tidak menerbitkannya.
- Jangan salin kode atau data situs FFWS/BPBD tanpa izin.
- Jangan jalankan `npm audit fix --force` (merusak `@capacitor/cli`).

### Status
- Prototipe: simulasi + mode data resmi (belum terhubung, butuh `FLOOD_LIVE_URL`) + panel hujan WeatherAPI.
- Wilayah Pantau Banjir: Bandung Raya (Citarum: Majalaya, Sapan, Dayeuhkolot). Ambang dan jeda masih angka demo.
- Belum ada: data tinggi muka air nyata, validasi ambang dan jeda, notifikasi push, uji pengguna, simulasi evakuasi, uji APK menyeluruh (pemilik baru mencoba di satu ponsel).
