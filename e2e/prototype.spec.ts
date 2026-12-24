import { expect, test, type Page } from '@playwright/test'
import { mockSupabase, signIn } from './support/supabase'

async function doAt(page: Page, place: string, action: string) {
  await page.getByRole('button', { name: place }).click()
  await page.getByRole('button', { name: new RegExp(`^${action}`) }).click()
}

const rain = (page: Page) => page.getByRole('button', { name: 'Turunkan hujan' }).click()

test.describe('Stage B prototype on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } })

  test('wins by treating the causes in the right order', async ({ page }) => {
    await page.goto('/prototype/level-1')
    await expect(page.getByText('PROTOTIPE · DATA SIMULASI')).toBeVisible()
    await page.getByRole('button', { name: /Mulai Normal/ }).click()

    await doAt(page, 'Tebing sungai', 'Tanam pohon')
    await doAt(page, 'Permukiman warga', 'Ajak dan edukasi warga')
    await rain(page)
    await expect(page.getByTestId('rain-report')).toContainText('akarnya belum kuat')
    await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()

    await doAt(page, 'Bantaran sungai', 'Angkut sampah')
    await doAt(page, 'Saluran pembuangan', 'Bangun pengolah limbah')
    await rain(page)
    await page.getByRole('button', { name: 'Lihat hasil' }).click()

    await expect(page.getByTestId('result')).toContainText('Sungai pulih')
    await expect(page.getByTestId('water')).toContainText('95')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })

  test('shows what is still wrong after only cleaning up', async ({ page }) => {
    await page.goto('/prototype/level-1')
    await page.getByRole('button', { name: /Mulai Normal/ }).click()

    await doAt(page, 'Bantaran sungai', 'Angkut sampah')
    await rain(page)
    await expect(page.getByTestId('rain-report')).toContainText('Sampah kembali lagi')
    await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()
    await rain(page)
    await page.getByRole('button', { name: 'Lihat hasil' }).click()

    await expect(page.getByTestId('result')).toContainText('Sungai belum pulih')
    await expect(page.getByTestId('result')).toContainText('Limbah rumah belum diolah')
  })
})

test('saves a win for a signed-in player', async ({ page }) => {
  const supabase = await mockSupabase(page, { signedIn: false })
  await signIn(page)
  await page.goto('/prototype/level-1')
  await page.getByRole('button', { name: /Mulai Normal/ }).click()

  await doAt(page, 'Tebing sungai', 'Tanam pohon')
  await doAt(page, 'Permukiman warga', 'Ajak dan edukasi warga')
  await rain(page)
  await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()
  await doAt(page, 'Bantaran sungai', 'Angkut sampah')
  await doAt(page, 'Saluran pembuangan', 'Bangun pengolah limbah')
  await rain(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()

  await expect(page.getByTestId('save-status')).toContainText('Progres tersimpan')
  expect(supabase.stageBRequests).toEqual([
    expect.objectContaining({
      p_difficulty: 'normal',
      p_reason: 'completed',
      p_actions: ['tanam', 'edukasi', 'rain', 'angkut', 'ipal', 'rain'],
    }),
  ])
})
