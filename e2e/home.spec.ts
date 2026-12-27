import { expect, test, type Page } from '@playwright/test'
import { mockSupabase, signIn } from './support/supabase'
import { markOnboardingDone } from './support/ui'

test.use({ viewport: { width: 360, height: 740 } })

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
})

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('the two main choices and the roles are visible without signing up', async ({ page }) => {
  await mockSupabase(page)
  await page.goto('/')

  await expect(page.getByRole('link', { name: /Mulai Bermain/ })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('link', { name: /Pantau Banjir/ })).toBeInViewport({ ratio: 1 })
  const roles = page.getByRole('navigation', { name: 'Siapa kamu?' }).getByRole('link')
  await expect(roles).toHaveCount(3)
  for (const role of ['student', 'teacher', 'resident']) {
    await expect(page.locator(`[data-character="${role}"]`)).toBeVisible()
  }
  await expect(page.getByTestId('connection')).toContainText('Online')
  await expect(page.getByRole('link', { name: /Mode Petualangan/ })).toBeHidden()
})

test('a guest can start playing', async ({ page }) => {
  await mockSupabase(page)
  await page.goto('/')

  await page.getByRole('link', { name: /Mulai Bermain/ }).click()
  await expect(page).toHaveURL(/\/briefing\/west-java\/1$/)
  await page.getByRole('link', { name: /Mulai Simulasi/ }).click()
  await expect(page.getByRole('button', { name: 'Turunkan hujan' })).toBeVisible()
})

test('a resident can find where to sign up with email', async ({ page }) => {
  await mockSupabase(page)
  await page.goto('/')

  await expect(page.getByText('Minta izin orang tua atau guru', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: /Daftar pakai email/ }).click()

  await expect(page).toHaveURL(/\/login\?signup=1$/)
  await expect(page.getByRole('button', { name: /Buat Akun/ })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Siapa kamu?' })).toHaveCount(0)
})

test('nothing overflows at 360 px and every control is big enough to tap', async ({ page }) => {
  await mockSupabase(page)
  await page.goto('/')
  await page.getByRole('button', { name: /Lihat semua mode/ }).click()
  await expect(page.getByRole('link', { name: /Mode Petualangan/ })).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(0)

  for (const control of await page.locator('main a:visible, main button:visible').all()) {
    const box = (await control.boundingBox())!
    expect(box.height, await control.innerText()).toBeGreaterThanOrEqual(44)
  }
})

test('losing the connection shows Offline with a short message', async ({ page, context }) => {
  await mockSupabase(page)
  await page.goto('/')
  await expect(page.getByTestId('connection')).toContainText('Online')

  await context.setOffline(true)
  await expect(page.getByTestId('connection')).toContainText('Offline')
  await expect(page.getByText(/Tidak ada internet/)).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByTestId('connection')).toContainText('Online')
})

test('a signed-in player continues with the next mission', async ({ page }) => {
  const supabase = await mockSupabase(page)
  supabase.setCompletedFirstMission()
  await signIn(page)

  const resume = page.getByRole('link', { name: /Lanjutkan/ })
  await expect(resume).toContainText('Pemulihan Satwa Hutan')
  await expect(resume).toHaveAttribute('href', '/briefing/west-java/2')
  await expect(page.getByRole('button', { name: 'Keluar' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Siapa kamu?' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Daftar pakai email/ })).toHaveCount(0)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})
