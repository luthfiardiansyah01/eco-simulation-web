import { expect, test } from '@playwright/test'
import { completeLevelTwo, openLevelTwo, plantTree } from './support/mission'

test('guest can complete level 2 and is prompted to sign in', async ({ page }) => {
  await openLevelTwo(page)
  await completeLevelTwo(page)

  await expect(page.getByTestId('mission-complete')).toBeVisible()
  await expect(page.getByTestId('mission-progress')).toHaveText('100%')
  await expect(page.getByText('⚠ Masuk untuk menyimpan progres')).toBeVisible()
})

test('the screen always says what to do next', async ({ page }) => {
  await openLevelTwo(page)
  const step = page.getByTestId('next-step')

  await expect(step).toContainText('tekan Tanam Pohon')
  await plantTree(page, 8, 23)
  await expect(step).toContainText('tekan Drone')
})

test('a mission only offers the actions that help it', async ({ page }) => {
  await openLevelTwo(page)
  await expect(page.getByTestId('action-deploy_drone')).toBeVisible()
  await expect(page.getByTestId('action-clean_waste')).toHaveCount(0)
  await expect(page.getByTestId('action-build_filter')).toHaveCount(0)
})
