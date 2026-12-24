import { expect, type Page } from '@playwright/test'

export const LEVEL_ONE_PATH = '/play/west-java/1?difficulty=normal'
export const LEVEL_TWO_PATH = '/play/west-java/2?difficulty=normal'

/** Level 1: rounds of planning and rain. */
export async function openLevelOne(page: Page) {
  await page.goto(LEVEL_ONE_PATH)
  await expect(page.getByRole('button', { name: 'Turunkan hujan' })).toBeVisible()
}

export async function doAt(page: Page, place: string, action: string) {
  await page.getByRole('button', { name: place }).click()
  await page.getByRole('button', { name: new RegExp(`^${action}`) }).click()
}

export const letItRain = (page: Page) =>
  page.getByRole('button', { name: 'Turunkan hujan' }).click()

export async function completeLevelOne(page: Page) {
  await doAt(page, 'Tebing sungai', 'Tanam pohon')
  await doAt(page, 'Permukiman warga', 'Ajak dan edukasi warga')
  await letItRain(page)
  await page.getByRole('button', { name: 'Lanjut ke ronde 2' }).click()
  await doAt(page, 'Bantaran sungai', 'Angkut sampah')
  await doAt(page, 'Saluran pembuangan', 'Bangun pengolah limbah')
  await letItRain(page)
  await page.getByRole('button', { name: 'Lihat hasil' }).click()
}

/** Level 2: one action at a time. */
export async function openLevelTwo(page: Page) {
  await page.goto(LEVEL_TWO_PATH)
  await expect(page.getByTestId('action-plant_tree')).toBeVisible()
}

export async function plantTree(page: Page, times: number, startTrees: number) {
  const button = page.getByTestId('action-plant_tree')
  for (let i = 1; i <= times; i += 1) {
    await expect(button).toBeEnabled()
    await button.click()
    await expect(page.getByTestId('resource-trees')).toHaveText(`${startTrees + 10 * i}/100`)
  }
}

export async function completeLevelTwo(page: Page) {
  // Normal difficulty starts at 23 trees, 22% biodiversity and 3 drones.
  await plantTree(page, 8, 23)
  await page.getByTestId('action-deploy_drone').click()
  await page.getByTestId('action-deploy_drone').click()
}
