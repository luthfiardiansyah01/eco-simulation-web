import { expect, test } from '@playwright/test'
import {
  BLOCKS,
  completeLevelTwo,
  doAt,
  endSeason,
  mapForest,
  openLevelTwo,
} from './support/mission'
import { markOnboardingDone } from './support/ui'

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
})

test.describe('level 2 on a small phone', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test('a guest wins by finding out, guarding the planting and helping residents', async ({ page }) => {
    await openLevelTwo(page)
    await expect(page.getByText('DATA SIMULASI')).toBeVisible()
    await completeLevelTwo(page)

    await expect(page.getByTestId('result')).toContainText('Satwa kembali')
    await expect(page.getByTestId('habitat')).toContainText('95')
    await expect(page.getByTestId('save-status')).toContainText('Masuk untuk menyimpan')
    await expect(page.getByRole('link', { name: '📝 Kuis dan refleksi' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
})

test('a patrol in the wrong block is explained, and a new try starts over', async ({ page }) => {
  await openLevelTwo(page)
  const logged = await mapForest(page)
  await doAt(page, BLOCKS.find((block) => block !== logged)!, 'Kirim patroli')
  await doAt(page, 'Lahan gundul', 'Tanam pohon asli')
  await endSeason(page)

  const report = page.getByTestId('season-report')
  await expect(report).toContainText(`blok yang salah. Pembalakan terjadi di ${logged}`)
  await expect(report).toContainText('Bibit yang tidak dijaga ikut ditebang')

  await page.getByRole('button', { name: 'Lanjut ke musim 2' }).click()
  await endSeason(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()
  await expect(page.getByTestId('result')).toContainText('Hutan belum pulih')

  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.getByTestId('season')).toHaveText('Musim 1 dari 2')
  await expect(page.getByTestId('coins')).toContainText('6 koin')
})

test('the briefing shows the money of the chosen difficulty', async ({ page }) => {
  await page.goto('/briefing/west-java/2')
  const stats = page.getByTestId('starting-stats')
  await expect(stats).toContainText('Dana musim 1')
  await page.getByRole('link', { name: /Sulit/ }).click()
  await expect(page).toHaveURL(/difficulty=hard$/)
  await page.getByRole('link', { name: /Mulai Simulasi/ }).click()

  await expect(page).toHaveURL(/\/play\/west-java\/2\?difficulty=hard$/)
  await expect(page.getByTestId('coins')).toContainText('6 koin')
})

test('an unknown difficulty falls back to normal', async ({ page }) => {
  await page.goto('/briefing/west-java/2?difficulty=impossible')
  await expect(page.getByText('Mode Normal')).toBeVisible()
  await expect(page.locator('a[aria-current="true"]')).toContainText('Normal')
})
