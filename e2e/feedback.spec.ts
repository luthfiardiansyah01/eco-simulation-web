import { expect, test } from '@playwright/test'
import { FAKE_SUPABASE_URL } from './support/supabase'

test('a guest sends feedback from the home page, and can retry', async ({ page }) => {
  const requests: Record<string, unknown>[] = []
  await page.route(`${FAKE_SUPABASE_URL}/rest/v1/rpc/submit_feedback`, async (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    requests.push(route.request().postDataJSON())
    await route.fulfill(
      requests.length === 1
        ? { status: 500, headers, json: { message: 'down' } }
        : { status: 200, headers, json: null }
    )
  })
  await page.addInitScript(() => localStorage.setItem('ecosim_onboarding_done', '1'))
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await page.getByRole('link', { name: /Beri Masukan/ }).click()

  const send = page.getByRole('button', { name: 'Kirim masukan' })
  await expect(send).toBeDisabled()
  await page.getByText('Siswa', { exact: true }).click()
  await page.getByText('Lumayan').click()
  await page.getByText('Seru', { exact: true }).click()
  await page.getByRole('textbox').fill('Tombolnya kecil')
  await send.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Belum terkirim' })).toBeVisible()
  await send.click()
  await expect(page.getByText('Masukanmu sudah terkirim')).toBeVisible()

  expect(requests).toHaveLength(2)
  expect(requests[1]).toMatchObject({ p_role: 'student', p_ease: 2, p_fun: 3, p_comment: 'Tombolnya kecil' })
  expect(requests[1].p_id).toBe(requests[0].p_id)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
