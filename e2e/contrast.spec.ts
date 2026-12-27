import { expect, test, type Locator } from '@playwright/test'

/** Contrast of the text against the colours painted behind it (WCAG 2). */
function contrast(label: Locator) {
  return label.evaluate((element) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const rgba = (colour: string) => {
      canvas.clearRect(0, 0, 1, 1)
      canvas.fillStyle = colour
      canvas.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const over = (top: number[], under: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
    const layers: number[][] = []
    for (let node: Element | null = element; node; node = node.parentElement) {
      layers.push(rgba(getComputedStyle(node).backgroundColor))
    }
    const background = layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255, 1])
    const text = over(rgba(getComputedStyle(element).color), background)
    const luminance = (colour: number[]) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const v = colour[i] / 255
        return sum + weight * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      }, 0)
    const [light, dark] = [luminance(text), luminance(background)].sort((a, b) => b - a)
    return (light + 0.05) / (dark + 0.05)
  })
}

for (const theme of ['light', 'dark']) {
  for (const path of ['/play/west-java/1', '/play/west-java/2', '/flood']) {
    test(`the simulation label is readable on ${path} in the ${theme} theme`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('ecosim_theme', value), theme)
      await page.goto(path)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      expect(await contrast(page.getByText('DATA SIMULASI', { exact: true }))).toBeGreaterThanOrEqual(4.5)
    })
  }
}
