import { expect, test } from '@playwright/test'
import { openLevelTwo, completeLevelOne, doAt } from './support/mission'
import { mockSupabase } from './support/supabase'
import { markOnboardingDone } from './support/ui'

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
  await mockSupabase(page)
})

test('guest can navigate from home to gameplay and back', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Lihat semua mode/ }).click()
  await page.locator('a[href="/region"]').click()
  await expect(page).toHaveURL(/\/region$/)
  await expect(page.getByRole('heading', { name: 'Mode Petualangan' })).toBeVisible()

  await page.locator('a[href="/mission/west-java"]').click()
  await expect(page).toHaveURL(/\/mission\/west-java$/)
  await expect(page.getByText('Inisiatif Pembersihan Sungai')).toBeVisible()

  await page.locator('a[href="/briefing/west-java/1"]').click()
  await expect(page).toHaveURL(/\/briefing\/west-java\/1$/)
  await expect(page.getByText('Latar Belakang')).toBeVisible()

  await page.getByRole('link', { name: /Mulai Simulasi/ }).click()
  await expect(page).toHaveURL(/\/play\/west-java\/1\?difficulty=normal$/)
  await expect(page.getByRole('button', { name: 'Turunkan hujan' })).toBeVisible()

  await page.locator('a[href="/briefing/west-java/1?difficulty=normal"]').click()
  await expect(page).toHaveURL(/\/briefing\/west-java\/1\?difficulty=normal$/)
  await expect(page.getByText('Objektif Misi')).toBeVisible()
})

test.describe('leaving an unfinished game', () => {
  const dialog = 'Keluar dari permainan?'

  test('the back link asks first and can be cancelled', async ({ page }) => {
    await openLevelTwo(page)
    await doAt(page, 'Pos pemantau', 'Terbangkan drone')

    await page.getByRole('link', { name: 'Kembali ke Pengantar' }).click()
    await expect(page.getByRole('alertdialog', { name: dialog })).toBeVisible()
    await page.getByRole('button', { name: 'Lanjut Bermain' }).click()
    await expect(page.getByRole('alertdialog')).toBeHidden()
    await expect(page.getByTestId('coins')).toContainText('5 koin')

    await page.getByRole('link', { name: 'Kembali ke Pengantar' }).click()
    await page.getByRole('button', { name: 'Keluar main' }).click()
    await expect(page).toHaveURL(/\/briefing\/west-java\/2\?difficulty=hard$/)
  })

  test('the back button asks first and keeps the game', async ({ page }) => {
    await page.goto('/briefing/west-java/2?difficulty=hard')
    await page.getByRole('link', { name: /Mulai Simulasi/ }).click()
    await doAt(page, 'Pos pemantau', 'Terbangkan drone')

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await page.goBack()
      await expect(page.getByRole('alertdialog', { name: dialog })).toBeVisible()
      await page.getByRole('button', { name: 'Lanjut Bermain' }).click()
      await expect(page).toHaveURL(/\/play\/west-java\/2/)
      await expect(page.getByTestId('coins')).toContainText('5 koin')
    }

    await page.goBack()
    await page.getByRole('button', { name: 'Keluar main' }).click()
    await expect(page).toHaveURL(/\/briefing\/west-java\/2\?difficulty=hard$/)
  })

  test('a finished game is left without a question', async ({ page }) => {
    await page.goto('/briefing/west-java/1')
    await page.getByRole('link', { name: /Mulai Simulasi/ }).click()
    await completeLevelOne(page)

    await page.goBack()
    await expect(page).toHaveURL(/\/briefing\/west-java\/1/)
    await expect(page.getByRole('alertdialog')).toBeHidden()
  })
})

test('the game leads back to its briefing', async ({ page }) => {
  await openLevelTwo(page)
  await page.getByRole('link', { name: 'Kembali ke Pengantar' }).click()
  await expect(page).toHaveURL(/\/briefing\/west-java\/2\?difficulty=hard$/)
})

test('home tutorial can be reopened manually', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Selamat Datang di VRASS!')).not.toBeVisible()

  await page.getByRole('button', { name: '❓ Tutorial' }).click()
  await expect(page.getByText('Selamat Datang di VRASS!')).toBeVisible()
  await expect(page.getByText('1 / 8')).toBeVisible()

  await page.getByRole('button', { name: 'Lanjut →' }).click()
  await expect(page.getByText('Tekan Mulai Bermain')).toBeVisible()

  await page.getByRole('button', { name: '← Kembali' }).click()
  await page.getByRole('button', { name: 'Lewati' }).click()
  await expect(page.getByText('Tekan Mulai Bermain')).not.toBeVisible()
})
