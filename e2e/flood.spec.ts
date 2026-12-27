import { expect, test } from '@playwright/test'
import { mockSupabase } from './support/supabase'
import { markOnboardingDone } from './support/ui'

test.beforeEach(async ({ page }, testInfo) => {
  await markOnboardingDone(page)
  // The first-visit guide covers the page, so only its own test sees it.
  if (!testInfo.tags.includes('@first-visit')) {
    await page.addInitScript(() => localStorage.setItem('vrass_flood_tour_seen', '1'))
  }
  await mockSupabase(page)
})

test('home links to the flood monitor, which is labelled as simulated data', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Pantau Banjir/ }).click()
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
  await page.getByRole('button', { name: '↺ Ulang' }).click()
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
  await expect(posts).toContainText('Pos Majalaya')
  await expect(posts).toContainText('Pos Dayeuhkolot')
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
  await expect(panel).toContainText('Pos Majalaya')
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
  // A fixed browser clock, so the result does not depend on the day the test
  // runs. 20:00 UTC is already the next day in WIB.
  await page.clock.setFixedTime(new Date('2027-03-16T20:00:00Z'))
  await page.goto('/flood')
  const posts = page.getByRole('region', { name: 'Pos pengamatan' })
  await expect(posts).toContainText('(waktu simulasi)')
  await expect(posts).toContainText('Rab 17 Mar, 03.00 WIB')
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

test('the guide shows on the first visit, can be skipped and replayed', { tag: '@first-visit' }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/flood')

  const guide = page.locator('.driver-popover')
  const titles = ['Status peringatan', 'Pos pengamatan', 'Kontrol simulasi', 'Arti peringatan']
  for (const [index, title] of titles.entries()) {
    await expect(guide).toContainText(title)
    await expect(guide).toContainText(`${index + 1} / 4`)
    // Big enough to tap, and inside the screen.
    const next = guide.locator('.driver-popover-next-btn')
    expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expect(next).toBeInViewport({ ratio: 1 })
    await expect(guide.getByRole('button', { name: 'Lewati panduan' })).toBeInViewport({ ratio: 1 })
    await next.click()
  }
  await expect(guide).toHaveCount(0)
  await expect(page.getByText('DATA SIMULASI')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Ulangi panduan' })).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(guide).toHaveCount(0)

  await page.getByRole('button', { name: 'Ulangi panduan' }).click()
  await expect(guide).toContainText('Status peringatan')
  await guide.getByRole('button', { name: 'Lewati panduan' }).click()
  await expect(guide).toHaveCount(0)
})

test('lists who looks after the Cikapundung, as information only', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/flood')
  await page.getByText('Pihak terkait Sungai Cikapundung (Dago)').click()
  await expect(page.getByText('mereka bukan mitra VRASS')).toBeVisible()
  await expect(page.getByText('Komunitas Cika-Cika', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
