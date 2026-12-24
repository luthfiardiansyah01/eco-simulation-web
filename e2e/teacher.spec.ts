import { expect, test } from '@playwright/test'

test('guests are sent from the teacher area to sign in', async ({ page }) => {
  await page.goto('/teacher')

  await expect(page).toHaveURL(/\/login$/)
})

test('guests cannot open class results', async ({ page }) => {
  await page.goto('/teacher/class/aaaaaaaa-0000-0000-0000-000000000000')

  await expect(page).toHaveURL(/\/login$/)
})
