import { expect, test } from '@playwright/test'
import { FAKE_SUPABASE_URL } from './support/supabase'

test.use({ viewport: { width: 360, height: 740 } })

test('a wrong address shows our own page with a way home', async ({ page }) => {
  await page.goto('/tidak-ada')
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible()
  await page.getByRole('link', { name: 'Ke Beranda' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('the profile says so when achievements cannot be loaded', async ({ page }) => {
  await page.route(`${FAKE_SUPABASE_URL}/rest/v1/achievements**`, (route) => route.abort())
  await page.goto('/profile')
  await expect(page.getByText('Gagal memuat achievement')).toBeVisible({ timeout: 30_000 })
})

test('the flood controls and back links are big enough to tap', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vrass_flood_tour_seen', '1'))
  for (const [path, name] of [
    ['/flood', 'Simulasi'],
    ['/flood', 'Data resmi'],
    ['/flood', '4×'],
    ['/flood', 'Uji getaran'],
  ]) {
    await page.goto(path)
    const box = await page.getByRole('button', { name }).first().boundingBox()
    expect(box!.height, name).toBeGreaterThanOrEqual(44)
  }
  for (const path of ['/settings', '/privacy', '/profile', '/leaderboard']) {
    await page.goto(path)
    const box = await page.getByRole('link', { name: '← Kembali ke Menu' }).boundingBox()
    expect(box!.height, path).toBeGreaterThanOrEqual(44)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
