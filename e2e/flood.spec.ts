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
