import { expect, test } from '@playwright/test'

test('a student signs in with class code, number and PIN', async ({ page }) => {
  let sent: unknown
  await page.route('**/api/student/login', async (route) => {
    sent = route.request().postDataJSON()
    await route.fulfill({ status: 401, json: { error: 'invalid' } })
  })

  await page.goto('/login')
  await page.getByRole('link', { name: 'Masuk sebagai siswa (kode kelas)' }).click()
  await expect(page).toHaveURL(/\/student-login$/)

  // Text typed before hydration is reset by React, so retry.
  await expect(async () => {
    await page.getByLabel('Kode kelas').fill('abc123def0')
    await page.getByLabel('Nomor siswa').fill('7a')
    await page.getByLabel('PIN').fill('123456')
    await page.getByRole('button', { name: 'Masuk' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'PIN salah' })).toBeVisible({ timeout: 1000 })
  }).toPass()

  expect(sent).toEqual({ code: 'abc123def0', number: 7, pin: '123456' })
})
