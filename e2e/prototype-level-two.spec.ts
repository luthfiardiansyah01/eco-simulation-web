import { expect, test, type Page } from '@playwright/test'
import { mockSupabase, signIn } from './support/supabase'

const BLOCKS = ['Blok Mata Air', 'Blok Bukit', 'Blok Lembah']

async function doAt(page: Page, place: string, action: string) {
  await page.getByRole('button', { name: place }).click()
  await page.getByRole('button', { name: new RegExp(`^${action} ·`) }).click()
}

const endSeason = (page: Page) => page.getByRole('button', { name: 'Akhiri musim' }).click()

/** Fly the drone and read which block it found. */
async function mapForest(page: Page) {
  await doAt(page, 'Pos pemantau', 'Terbangkan drone')
  const clue = page.getByText(/Peta drone: penebangan ada di/)
  await expect(clue).toBeVisible()
  const text = await clue.innerText()
  return BLOCKS.find((block) => text.includes(block))!
}

test.describe('level 2 prototype on a small phone', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test.beforeEach(async ({ page }) => {
    await page.goto('/prototype/level-2')
    await expect(page.getByText('PROTOTIPE · DATA SIMULASI')).toBeVisible()
    await page.getByRole('button', { name: /Mulai Sulit/ }).click()
  })

  test('wins by mapping, guarding the planting and helping residents', async ({ page }) => {
    const logged = await mapForest(page)
    await doAt(page, logged, 'Kirim patroli')
    await doAt(page, 'Lahan gundul', 'Tanam pohon asli')
    await endSeason(page)
    await page.getByRole('button', { name: 'Lanjut ke musim 2' }).click()

    await doAt(page, logged, 'Kirim patroli')
    await doAt(page, 'Kampung', 'Bantu usaha lain untuk warga')
    await endSeason(page)
    await page.getByRole('button', { name: 'Lihat hasil' }).click()

    await expect(page.getByTestId('result')).toContainText('Satwa kembali')
    await expect(page.getByTestId('habitat')).toContainText('95')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })

  test('sends a signed-in win to the server', async ({ page }) => {
    const supabase = await mockSupabase(page)
    await signIn(page)
    await page.goto('/prototype/level-2')
    await page.getByRole('button', { name: /Mulai Sulit/ }).click()

    const logged = await mapForest(page)
    await doAt(page, logged, 'Kirim patroli')
    await doAt(page, 'Lahan gundul', 'Tanam pohon asli')
    await endSeason(page)
    await page.getByRole('button', { name: 'Lanjut ke musim 2' }).click()
    await doAt(page, logged, 'Kirim patroli')
    await doAt(page, 'Kampung', 'Bantu usaha lain untuk warga')
    await endSeason(page)
    await page.getByRole('button', { name: 'Lihat hasil' }).click()

    await expect(page.getByTestId('save-status')).toContainText('Progres tersimpan')
    const patrol = `patroli${BLOCKS.indexOf(logged) + 1}`
    expect(supabase.stageBRequests).toEqual([
      expect.objectContaining({
        p_difficulty: 'hard',
        p_reason: 'completed',
        p_actions: ['drone', patrol, 'asli', 'musim', patrol, 'usaha', 'musim'],
      }),
    ])
  })

  test('explains a patrol in the wrong block', async ({ page }) => {
    const logged = await mapForest(page)
    await doAt(page, BLOCKS.find((block) => block !== logged)!, 'Kirim patroli')
    await doAt(page, 'Lahan gundul', 'Tanam pohon asli')
    await endSeason(page)

    const report = page.getByTestId('season-report')
    await expect(report).toContainText(`blok yang salah. Pembalakan terjadi di ${logged}`)
    await expect(report).toContainText('Bibit yang tidak dijaga ikut ditebang')
  })
})
