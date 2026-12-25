import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTranslator } from '@/lib/i18n'

/** A fresh module, so its in-memory "seen" flag starts unset. */
async function load() {
  vi.resetModules()
  return import('@/lib/flood/tour')
}

beforeEach(() => window.localStorage.clear())

describe('flood tour memory', () => {
  it('shows the tour once and remembers it', async () => {
    const first = await load()
    expect(first.hasSeenTour()).toBe(false)
    first.markTourSeen()

    const nextVisit = await load()
    expect(nextVisit.hasSeenTour()).toBe(true)
  })

  it('does not fail when storage is blocked', async () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    const tour = await load()

    expect(tour.hasSeenTour()).toBe(false)
    expect(() => tour.markTourSeen()).not.toThrow()
    expect(tour.hasSeenTour()).toBe(true)
  })
})

describe('flood tour steps', () => {
  const text = (steps: { popover?: { title?: unknown; description?: unknown } }[]) =>
    steps.flatMap((step) => [String(step.popover?.title), String(step.popover?.description)])

  it('explains the status, posts, controls and the three warning levels', async () => {
    const { floodTourSteps } = await load()
    const steps = floodTourSteps(createTranslator('id'))

    expect(steps.map((step) => step.element)).toEqual([
      '[data-tour="alert"]',
      '[data-tour="posts"]',
      '[data-tour="controls"]',
      undefined,
    ])
    expect(text(steps).join(' ')).toContain('bukan berarti aman')
    for (const level of ['Waspada', 'Siaga', 'Awas']) {
      expect(steps[3].popover?.description).toContain(`${level}:`)
    }
  })

  it('has English for every sentence', async () => {
    const { floodTourSteps } = await load()
    const indonesian = text(floodTourSteps(createTranslator('id')))
    const english = text(floodTourSteps(createTranslator('en')))

    english.forEach((sentence, index) => expect(sentence).not.toBe(indonesian[index]))
  })
})
