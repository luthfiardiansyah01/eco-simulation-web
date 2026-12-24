import { expect, test } from '@playwright/test'
import { mockSupabase } from './support/supabase'
import { markOnboardingDone } from './support/ui'

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
  await mockSupabase(page)
})

test('home links to the flood monitor, which is labelled as simulated data', async ({ page }) => {
  await page.goto('/')
  await page.locator('a[href="/flood"]').click()
  await expect(page).toHaveURL(/\/flood$/)
  await expect(page.getByRole('heading', { name: 'Pantau Banjir Hulu-Hilir' })).toBeVisible()
  await expect(page.getByText('DATA SIMULASI')).toBeVisible()
  await expect(page.getByText(/tidak menerbitkan peringatan resmi/)).toBeVisible()
})

test('major flood scenario raises the downstream alert to Awas', async ({ page }) => {
  await page.goto('/flood')
  await page.getByRole('button', { name: /Banjir besar/ }).click()
  await page.getByRole('button', { name: '4×' }).click()
  await page.getByRole('button', { name: /Mulai/ }).first().click()

  const banner = page.getByTestId('flood-alert')
  await expect(banner).toContainText('Awas', { timeout: 60_000 })
  await expect(banner).toContainText(/Segera menuju titik evakuasi/)

  await page.getByRole('button', { name: /Jeda/ }).click()
  await page.getByRole('button', { name: /Ulang/ }).click()
  await expect(page.getByTestId('flood-alert')).toContainText('Normal')
})

test('flood monitor fits a phone screen without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/flood')
  await expect(page.getByText('DATA SIMULASI')).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(0)
})

test('observation posts, warning board and alert history follow the scenario', async ({ page }) => {
  await page.goto('/flood')
  const posts = page.getByRole('region', { name: 'Pos pengamatan' })
  await expect(posts.getByRole('row')).toHaveCount(4)
  await expect(page.getByRole('region', { name: /Papan peringatan/ })).toContainText('STATUS SUNGAI HILIR')
  await expect(page.getByText(/Belum ada perubahan status/)).toBeVisible()

  await page.getByRole('button', { name: /Banjir besar/ }).click()
  await page.getByRole('button', { name: '4×' }).click()
  await page.getByRole('button', { name: /Mulai/ }).first().click()

  const history = page.getByRole('region', { name: 'Riwayat peringatan' })
  await expect(history.getByRole('listitem').first()).toBeVisible({ timeout: 30_000 })
  await expect(posts).toContainText('Hujan')
})

function livePayload(downstreamStatus: string) {
  const now = Date.now()
  const post = (waterLevelCm: number, status: string) => ({
    waterLevelCm,
    rainfallMmH: null,
    raining: false,
    status,
  })
  return {
    configured: true,
    updatedAt: now,
    posts: {
      upstream: post(40, 'normal'),
      midstream: post(220, 'waspada'),
      downstream: post(670, downstreamStatus),
    },
  }
}

test('official data mode explains when no source is connected', async ({ page }) => {
  await page.route('**/api/flood/live', (route) => route.fulfill({ json: { configured: false } }))
  await page.goto('/flood')
  await page.getByRole('button', { name: 'Data resmi' }).click()
  const banner = page.getByTestId('flood-alert')
  await expect(banner).toContainText('Sumber data resmi belum dihubungkan')
  await expect(banner).not.toContainText('Normal')
})

test('official data mode shows the provider status and post names', async ({ page }) => {
  await page.route('**/api/flood/live', (route) => route.fulfill({ json: livePayload('siaga') }))
  await page.goto('/flood')
  await page.getByRole('button', { name: 'Data resmi' }).click()

  await expect(page.getByTestId('flood-alert')).toContainText('Siaga')
  const posts = page.getByRole('region', { name: 'Pos pengamatan' })
  await expect(posts).toContainText('Bendung Katulampa')
  await expect(posts).toContainText('Pintu Air Manggarai')
  await expect(posts).toContainText('670 cm')
  await expect(page.getByText('DATA RESMI', { exact: true })).toBeVisible()
  await expect(page.getByText('DATA SIMULASI', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Simulasi' }).click()
  await expect(page.getByText('DATA SIMULASI')).toBeVisible()
})

test('official data mode never shows "normal" when the feed fails', async ({ page }) => {
  await page.route('**/api/flood/live', (route) =>
    route.fulfill({ status: 502, json: { configured: true, error: 'upstream' } })
  )
  await page.goto('/flood')
  await page.getByRole('button', { name: 'Data resmi' }).click()
  const banner = page.getByTestId('flood-alert')
  await expect(banner).toContainText('Data resmi tidak dapat diambil')
  await expect(banner).toContainText('Jangan anggap sungai aman')
})

test('rain panel shows weather-service rainfall with attribution and a disclaimer', async ({ page }) => {
  const report = (currentMm: number) => ({
    observedAt: Date.now(),
    currentMm,
    condition: 'Light rain',
    nextMaxMm: 2.5,
    nextMaxChance: 80,
  })
  await page.route('**/api/flood/rain', (route) =>
    route.fulfill({
      json: {
        configured: true,
        fetchedAt: Date.now(),
        locations: { upstream: report(1.2), midstream: report(0), downstream: null },
      },
    })
  )
  await page.goto('/flood')
  const panel = page.getByRole('region', { name: 'Curah hujan sekitar pos' })
  await expect(panel).toContainText('Bendung Katulampa')
  await expect(panel).toContainText('1.2 mm')
  await expect(panel).toContainText('peluang hujan 80%')
  await expect(panel).toContainText('Tidak tersedia')
  await expect(panel).toContainText('bukan alat ukur hujan resmi')
  await expect(panel.getByRole('link', { name: /WeatherAPI.com/ })).toHaveAttribute(
    'href',
    'https://www.weatherapi.com/'
  )
})

test('rain panel says so when no key is configured', async ({ page }) => {
  await page.route('**/api/flood/rain', (route) => route.fulfill({ json: { configured: false } }))
  await page.goto('/flood')
  await expect(page.getByRole('region', { name: 'Curah hujan sekitar pos' })).toContainText(
    'belum dihubungkan'
  )
})

test('simulation clock starts at the current date, not a fixed old one', async ({ page }) => {
  await page.goto('/flood')
  const wib = new Date(Date.now() + 7 * 60 * 60_000)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const today = `${wib.getUTCDate()} ${months[wib.getUTCMonth()]}`
  const posts = page.getByRole('region', { name: 'Pos pengamatan' })
  await expect(posts).toContainText('(waktu simulasi)')
  await expect(posts).toContainText(today)
  await expect(posts).not.toContainText('5 Des')
})

test('a chosen scenario shows a start hint, and the rain label explains itself', async ({ page }) => {
  await page.goto('/flood')
  await page.getByRole('button', { name: /Banjir besar/ }).click()

  const hint = page.getByTestId('scenario-hint')
  await expect(hint).toContainText('Banjir besar')
  await expect(hint).toContainText('belum berjalan')

  const toggle = page.getByRole('button', { name: /Hujan \(simulasi\)/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#rain-help')).toContainText('bukan pengukuran')
  await toggle.click()
  await expect(page.locator('#rain-help')).toHaveCount(0)

  await hint.getByRole('button', { name: /Mulai skenario ini/ }).click()
  await expect(hint).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Jeda/ })).toBeVisible()
})

test('a forecast alert also states what the downstream gauge shows now', async ({ page }) => {
  await page.goto('/flood')
  await page.getByRole('button', { name: /Banjir besar/ }).click()
  await page.getByRole('button', { name: /Mulai/ }).first().click()

  const banner = page.getByTestId('flood-alert')
  await expect(banner).toContainText('Diperkirakan', { timeout: 60_000 })
  await expect(banner).toContainText('Hilir sekarang:')
  await expect(page.getByRole('region', { name: /Papan peringatan/ })).toContainText('PRAKIRAAN HILIR')
})

test('a phone shows all three posts in the river diagram', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/flood')
  const diagram = page.getByTestId('river-diagram-compact')
  await expect(diagram).toBeVisible()
  await expect(page.getByTestId('river-diagram-wide')).toBeHidden()
  await diagram.scrollIntoViewIfNeeded()
  for (const name of ['Simpul Hulu', 'Simpul Tengah', 'Simpul Hilir']) {
    await expect(diagram.getByText(name)).toBeInViewport({ ratio: 1 })
  }
})
