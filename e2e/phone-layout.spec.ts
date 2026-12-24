import { expect, test, type Page } from '@playwright/test'
import { openLevelOne } from './support/mission'
import { markOnboardingDone } from './support/ui'

const SCREENS = [
  { name: 'small portrait phone', width: 360, height: 640 },
  { name: 'tall portrait phone', width: 412, height: 915 },
  { name: 'small landscape phone', width: 640, height: 360 },
]

/** Text a player can actually see that is smaller than 11 px. */
const tinyText = (page: Page) =>
  page.locator('#gameplay-root').evaluate((root) =>
    [...root.querySelectorAll('*')]
      .filter((el) =>
        [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
        && el.getClientRects().length > 0
        && parseFloat(getComputedStyle(el).fontSize) < 11)
      .map((el) => el.textContent!.trim()))

for (const screen of SCREENS) {
  test(`gameplay is usable on a ${screen.name}`, async ({ page }) => {
    await page.setViewportSize(screen)
    await markOnboardingDone(page)
    await openLevelOne(page)
    // The development-only Next.js badge sits on top of the action bar.
    await page.addStyleTag({ content: 'nextjs-portal { display: none }' })

    // Upright in every orientation: nothing is rotated with CSS.
    await expect(page.locator('#gameplay-root')).toHaveCSS('transform', 'none')

    for (const action of ['clean_waste', 'plant_tree', 'scan_water', 'deploy_drone', 'build_filter']) {
      await expect(page.getByTestId(`action-${action}`)).toBeInViewport({ ratio: 1 })
    }
    await expect(page.getByTestId('exit-game')).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('env-pollution')).toBeInViewport({ ratio: 1 })

    // Upright, every objective is readable without scrolling the status panel.
    if (screen.height > screen.width) {
      for (const objective of await page.getByTestId('objective').all()) {
        await expect(objective).toBeInViewport({ ratio: 0.99 })
      }
    }

    const map = await page.locator('#gameplay-root canvas').boundingBox()
    expect(map!.height).toBeGreaterThanOrEqual(120)
    expect(map!.width).toBeGreaterThanOrEqual(300)

    await page.getByTestId('action-clean_waste').click()
    await expect(page.getByTestId('action-effect')).toBeInViewport({ ratio: 1 })
    expect(await tinyText(page)).toEqual([])
  })
}
