import { expect, test, type Page } from '@playwright/test'
import { mockSupabase } from './support/supabase'
import { markOnboardingDone } from './support/ui'
import { completeLevelOne, letItRain, openLevelOne } from './support/mission'

test.use({ viewport: { width: 360, height: 740 } })

test.beforeEach(async ({ page }) => {
  await markOnboardingDone(page)
  await mockSupabase(page)
})

async function makeItRain(page: Page) {
  await page.goto('/play/west-java/1')
  await page.getByRole('button', { name: 'Turunkan hujan' }).click()
  await expect(page.getByTestId('rain-report')).toBeVisible()
}

test('rain falls over the map and then clears', async ({ page }) => {
  await makeItRain(page)

  const rain = page.getByTestId('rain-overlay')
  await expect(rain).toBeInViewport()
  // Nothing was done this round, so trash floats by and the bank washes out.
  await expect(page.getByTestId('river-map')).toHaveAttribute('data-surge', 'trash muddy')
  await expect(rain).toHaveCount(0)
})

test('the in-app setting turns the rain off and is remembered', async ({ page }) => {
  await page.goto('/settings')
  const toggle = page.getByRole('switch', { name: 'Kurangi animasi' })
  await expect(async () => {
    if ((await toggle.getAttribute('aria-checked')) !== 'true') await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', 'true', { timeout: 1000 })
  }).toPass()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')

  await makeItRain(page)
  await expect(page.getByTestId('rain-overlay')).toHaveCount(0)
})

test('cleaned up trash does not float down the river', async ({ page }) => {
  await page.goto('/play/west-java/1')
  await page.getByRole('button', { name: /Bantaran sungai/ }).click()
  await page.getByRole('button', { name: /Angkut sampah/ }).click()
  await page.getByRole('button', { name: /Permukiman warga/ }).click()
  await page.getByRole('button', { name: /Ajak dan edukasi/ }).click()
  await page.getByRole('button', { name: 'Turunkan hujan' }).click()

  await expect(page.getByTestId('river-map')).toHaveAttribute('data-surge', 'muddy')
})

test('planted trees start small and the numbers end on the real values', async ({ page }) => {
  await page.goto('/play/west-java/1')
  const map = page.getByTestId('river-map')
  await expect(map).toHaveAttribute('data-grove', '0')

  await page.getByRole('button', { name: /Tebing sungai/ }).click()
  await page.getByRole('button', { name: /Tanam pohon/ }).click()
  await expect(map).toHaveAttribute('data-grove', '0.45')
  await expect(page.getByTestId('coins')).toContainText('3 koin')

  await page.getByRole('button', { name: 'Turunkan hujan' }).click()
  await expect(map).toHaveAttribute('data-grove', '1')
})

test('winning shows a short celebration that does not block the buttons', async ({ page }) => {
  await openLevelOne(page)
  await completeLevelOne(page)

  await expect(page.getByTestId('celebration')).toHaveCount(1)
  await expect(page.getByTestId('river-map')).toBeInViewport()
  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.getByRole('button', { name: 'Turunkan hujan' })).toBeVisible()
})

test('losing lists what is left and has no celebration', async ({ page }) => {
  await openLevelOne(page)
  await letItRain(page)
  await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()
  await letItRain(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()

  await expect(page.getByTestId('result').getByRole('listitem')).toHaveCount(3)
  await expect(page.getByTestId('celebration')).toHaveCount(0)
})

test('pages slide forward and back', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = []
    Object.assign(window, { seenTransitions: seen })
    const start = document.startViewTransition?.bind(document)
    if (!start) return
    document.startViewTransition = ((options: { types?: string[] }) => {
      seen.push(...(options.types ?? []))
      return start(options as never)
    }) as typeof document.startViewTransition
  })
  const seen = () =>
    page.evaluate(() => (window as unknown as { seenTransitions: string[] }).seenTransitions)

  await page.goto('/region')
  const back = page.getByRole('link', { name: 'Kembali ke Menu' })
  // A tap before React has taken over loads a new document, with no transition.
  await expect
    .poll(() => back.evaluate((link) => Object.keys(link).some((key) => key.startsWith('__react'))))
    .toBe(true)
  await back.click()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(seen).toEqual(['nav-back'])

  await page.getByRole('link', { name: /Mulai Bermain/ }).click()
  await expect(page).toHaveURL(/\/briefing\/west-java\/1$/)
  await expect.poll(seen).toEqual(['nav-back', 'nav-forward'])
})

test('the flood page moves with the readings but never flashes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vrass_flood_tour_seen', '1'))
  await page.goto('/flood')
  const start = page.getByRole('button', { name: /Mulai skenario ini/ })
  await expect
    .poll(() => start.evaluate((button) => Object.keys(button).some((key) => key.startsWith('__react'))))
    .toBe(true)
  await start.click()

  await expect(page.getByTestId('latest-downstream')).toHaveCount(1)
  // Let a few readings arrive.
  await page.waitForTimeout(3000)
  const endless = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations === Infinity).length
  )
  expect(endless).toBe(0)
})

test('home buttons ripple when pressed, unless motion is reduced', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: /Lihat semua mode/ })
  const ripple = button.locator('.press-ripple')

  await expect(async () => {
    await button.hover()
    await page.mouse.down()
    await expect(ripple).toHaveCount(1, { timeout: 500 })
    await page.mouse.up()
  }).toPass()
  await expect(ripple).toHaveCount(0)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button.hover()
  await page.mouse.down()
  await expect(ripple).toHaveCount(0)
  await page.mouse.up()
})

test('the device setting turns the rain off too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await makeItRain(page)
  await expect(page.getByTestId('rain-overlay')).toHaveCount(0)
})
