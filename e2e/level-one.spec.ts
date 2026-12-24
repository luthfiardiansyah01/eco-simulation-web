import { expect, test } from '@playwright/test'
import { completeLevelOne, doAt, letItRain, openLevelOne } from './support/mission'
import { markOnboardingDone } from './support/ui'

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
})

test.describe('level 1 on a small phone', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test('a guest wins by treating the causes in the right order', async ({ page }) => {
    await openLevelOne(page)
    await expect(page.getByText('DATA SIMULASI')).toBeVisible()
    await completeLevelOne(page)

    await expect(page.getByTestId('result')).toContainText('Sungai pulih')
    await expect(page.getByTestId('water')).toContainText('95')
    await expect(page.getByTestId('save-status')).toContainText('Masuk untuk menyimpan')
    await expect(page.getByRole('link', { name: '📝 Kuis dan refleksi' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
})

test('cleaning up alone shows what is still wrong, and a new try starts over', async ({ page }) => {
  await openLevelOne(page)

  await doAt(page, 'Bantaran sungai', 'Angkut sampah')
  await letItRain(page)
  await expect(page.getByTestId('rain-report')).toContainText('Sampah kembali lagi')
  await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()
  await letItRain(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()

  await expect(page.getByTestId('result')).toContainText('Sungai belum pulih')
  await expect(page.getByTestId('result')).toContainText('Limbah rumah belum diolah')

  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.getByTestId('round')).toHaveText('Ronde 1 dari 2')
  await expect(page.getByTestId('coins')).toContainText('5 koin')
})

test('the difficulty chosen in the briefing sets the money', async ({ page }) => {
  await page.goto('/briefing/west-java/1')
  await expect(page.getByTestId('starting-stats')).toContainText('Dana ronde 1')
  await page.getByRole('link', { name: /Sulit/ }).click()
  await expect(page).toHaveURL(/difficulty=hard$/)
  await page.getByRole('link', { name: /Mulai Simulasi/ }).click()

  await expect(page).toHaveURL(/\/play\/west-java\/1\?difficulty=hard$/)
  await expect(page.getByTestId('coins')).toContainText('4 koin')
})
