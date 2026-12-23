import { expect, test } from '@playwright/test'

test('guests are sent from the teacher area to sign in', async ({ page }) => {
  await page.goto('/teacher')

  await expect(page).toHaveURL(/\/login$/)
})
