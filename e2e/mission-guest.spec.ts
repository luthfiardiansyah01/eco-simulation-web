import { expect, test } from '@playwright/test'
import { cleanWaste, completeLevelOne, openLevelOne, plantTree } from './support/mission'

test('guest can complete level 1 and is prompted to sign in', async ({ page }) => {
  await openLevelOne(page)
  await completeLevelOne(page)

  await expect(page.getByTestId('mission-complete')).toBeVisible()
  await expect(page.getByTestId('mission-progress')).toHaveText('100%')
  await expect(page.getByText('⚠ Masuk untuk menyimpan progres')).toBeVisible()
})

test('the screen always says what to do next, and solved problems disappear', async ({ page }) => {
  await openLevelOne(page)
  const step = page.getByTestId('next-step')
  const markers = page.getByTestId('warning-toggle')

  await expect(step).toContainText('tekan Bersihkan')
  await expect(markers).toContainText('6 titik masalah')

  await cleanWaste(page, 5, 78)
  await expect(step).toContainText('tekan Tanam Pohon')
  await expect(markers).toContainText('4 titik masalah')

  await plantTree(page, 2, 23)
  await expect(markers).toContainText('2 titik masalah')
})

test('a mission only offers the actions that help it', async ({ page }) => {
  await openLevelOne(page)
  await expect(page.getByTestId('action-build_filter')).toBeVisible()
  await expect(page.getByTestId('action-deploy_drone')).toHaveCount(0)
  await expect(page.getByTestId('action-scan_water')).toHaveCount(0)

  await page.goto('/play/west-java/2')
  await expect(page.getByTestId('action-deploy_drone')).toBeVisible()
  await expect(page.getByTestId('action-clean_waste')).toHaveCount(0)
})
