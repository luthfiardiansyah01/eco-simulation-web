import { expect, test } from '@playwright/test'
import { mockSupabase } from './support/supabase'
import { gotoApp, markOnboardingDone } from './support/ui'

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
  await mockSupabase(page)
})

test('language selection localizes server pages and the gameplay client', async ({
  page,
}) => {
  await gotoApp(page, '/region')
  await expect(page.locator('html')).toHaveAttribute('lang', 'id')
  await expect(page.getByRole('heading', { name: 'Mode Petualangan' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Jawa Barat' })).toBeVisible()

  await gotoApp(page, '/mission/west-java')
  await expect(page.getByText('Inisiatif Pembersihan Sungai')).toBeVisible()
  await expect(page.getByText('Penyelesaian')).toBeVisible()

  await gotoApp(page, '/settings')
  await page.getByRole('button', { name: /English/ }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await gotoApp(page, '/')
  await expect(page.getByRole('link', { name: /Start Playing/ })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Who are you?' })).toBeVisible()
  await expect(page.getByText('River Ecosystem Simulation')).toBeVisible()
  await page.getByRole('button', { name: /See all modes/ }).click()
  await expect(page.getByRole('link', { name: /Adventure Mode/ })).toBeVisible()
  await expect(page.getByText('Classic Free Roam')).toBeVisible()

  await gotoApp(page, '/region')
  await expect(page.getByRole('heading', { name: 'Adventure Mode' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'West Java' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Central Java' })).toBeVisible()

  await gotoApp(page, '/mission/west-java')
  await expect(page.getByText('River Cleanup Initiative')).toBeVisible()
  await expect(page.getByText('Completion')).toBeVisible()

  await gotoApp(page, '/briefing/west-java/1')
  await expect(
    page.getByRole('heading', { name: 'River Cleanup Initiative' })
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Background' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Mission Objectives' })).toBeVisible()

  await gotoApp(page, '/play/west-java/1?difficulty=normal')
  await expect(page.getByRole('button', { name: 'Let it rain' })).toBeVisible()
  await expect(page.getByTestId('round')).toHaveText('Round 1 of 2')
  await page.getByRole('button', { name: 'River slope' }).click()
  await expect(page.getByRole('button', { name: 'Plant trees · 2 coins' })).toBeVisible()

  await gotoApp(page, '/play/west-java/2?difficulty=normal')
  await expect(page.getByTestId('season')).toHaveText('Season 1 of 2')
  await page.getByRole('button', { name: 'Hill Block' }).click()
  await expect(page.getByRole('button', { name: 'Send a patrol · 2 coins' })).toBeVisible()

  await gotoApp(page, '/privacy')
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible()

  await gotoApp(page, '/settings')
  await page.getByRole('button', { name: /Bahasa Indonesia/ }).click()
  await expect(page.getByRole('heading', { name: 'Pengaturan' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'id')

  await gotoApp(page, '/')
  await expect(page.getByRole('link', { name: /Mulai Bermain/ })).toBeVisible()
  await expect(page.getByText('Simulasi Ekosistem Sungai')).toBeVisible()
  await page.getByRole('button', { name: /Lihat semua mode/ }).click()
  await expect(page.getByRole('link', { name: /Mode Petualangan/ })).toBeVisible()
  await expect(page.getByText('Jelajah Bebas Klasik')).toBeVisible()

  await gotoApp(page, '/region')
  await expect(page.getByRole('heading', { name: 'Mode Petualangan' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Jawa Barat' })).toBeVisible()
})
