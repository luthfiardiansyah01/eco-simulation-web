import { expect, type Page } from '@playwright/test'

export const BLOCKS = ['Blok Mata Air', 'Blok Bukit', 'Blok Lembah']

/** Choose a place, then one of its actions. */
export async function doAt(page: Page, place: string, action: string) {
  await page.getByRole('button', { name: place }).click()
  await page.getByRole('button', { name: new RegExp(`^${action} ·`) }).click()
}

/** Level 1: rounds of planning and rain. */
export async function openLevelOne(page: Page) {
  await page.goto('/play/west-java/1?difficulty=normal')
  await expect(page.getByRole('button', { name: 'Turunkan hujan' })).toBeVisible()
}

export const letItRain = (page: Page) =>
  page.getByRole('button', { name: 'Turunkan hujan' }).click()

/** For tests about something else: the feedback popup would cover the result. */
export const skipFeedbackPopup = (page: Page) =>
  page.evaluate(() => localStorage.setItem('vrass_feedback_asked', '1'))

export async function completeLevelOne(page: Page, { feedback = false } = {}) {
  if (!feedback) await skipFeedbackPopup(page)
  await doAt(page, 'Tebing sungai', 'Tanam pohon')
  await doAt(page, 'Permukiman warga', 'Ajak dan edukasi warga')
  await letItRain(page)
  await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()
  await doAt(page, 'Bantaran sungai', 'Angkut sampah')
  await doAt(page, 'Saluran pembuangan', 'Bangun pengolah limbah')
  await letItRain(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()
}

/** Level 2: seasons of finding out, protecting and restoring. */
export async function openLevelTwo(page: Page) {
  await page.goto('/play/west-java/2?difficulty=hard')
  await expect(page.getByRole('button', { name: 'Akhiri musim' })).toBeVisible()
}

export const endSeason = (page: Page) =>
  page.getByRole('button', { name: 'Akhiri musim' }).click()

/** Fly the drone and read which block it found. */
export async function mapForest(page: Page) {
  await doAt(page, 'Pos pemantau', 'Terbangkan drone')
  const clue = page.getByText(/Peta drone: penebangan ada di/)
  await expect(clue).toBeVisible()
  const text = await clue.innerText()
  return BLOCKS.find((block) => text.includes(block))!
}

/** Returns the block that was being logged. */
export async function completeLevelTwo(page: Page) {
  await skipFeedbackPopup(page)
  const logged = await mapForest(page)
  await doAt(page, logged, 'Kirim patroli')
  await doAt(page, 'Lahan gundul', 'Tanam pohon asli')
  await endSeason(page)
  await page.getByRole('button', { name: 'Lanjut ke musim 2' }).click()
  await doAt(page, logged, 'Kirim patroli')
  await doAt(page, 'Kampung', 'Bantu usaha lain untuk warga')
  await endSeason(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()
  return logged
}
