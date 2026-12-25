import { expect, test } from '@playwright/test'
import { mockSupabase } from './support/supabase'

test.use({ viewport: { width: 360, height: 740 } })

test('the guide shows once, points at the buttons and can be replayed', async ({ page }) => {
  await mockSupabase(page)
  await page.goto('/')

  const guide = page.locator('.driver-popover')
  const titles = ['Mulai dari sini', 'Pantau Banjir', 'Siapa kamu?', 'Mode lain', 'Cara bermain']
  for (const [index, title] of titles.entries()) {
    await expect(guide).toContainText(title)
    await expect(guide).toContainText(`${index + 1} / ${titles.length}`)
    await expect(guide).toBeInViewport({ ratio: 1 })
    await guide.getByRole('button', { name: index === titles.length - 1 ? 'Mengerti' : 'Lanjut' }).click()
  }
  await expect(guide).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('link', { name: /Mulai Bermain/ })).toBeVisible()
  await page.waitForTimeout(800)
  await expect(guide).toHaveCount(0)

  await page.getByRole('button', { name: /Tutorial/ }).click()
  await expect(guide).toContainText('Mulai dari sini')
  await guide.getByRole('button', { name: 'Lewati panduan' }).click()
  await expect(guide).toHaveCount(0)
})
