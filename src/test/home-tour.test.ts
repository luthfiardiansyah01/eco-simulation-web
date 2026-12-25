import { beforeEach, describe, expect, it } from 'vitest'
import { HOME_TOUR_SEEN_KEY, hasSeenHomeTour, homeTourSteps, markHomeTourSeen } from '@/lib/home-tour'
import { createTranslator } from '@/lib/i18n'

beforeEach(() => window.localStorage.clear())

const text = (language: 'id' | 'en') =>
  homeTourSteps(createTranslator(language)).flatMap(({ popover }) => [
    String(popover?.title),
    String(popover?.description),
  ])

describe('home tour', () => {
  it('points at the home page controls and ends with how to play', () => {
    const steps = homeTourSteps(createTranslator('id'))

    expect(steps.map((step) => step.element)).toEqual([
      '[data-tour="play"]',
      '[data-tour="flood"]',
      '[data-tour="roles"]',
      '[data-tour="modes"]',
      undefined,
    ])
    expect(steps[4].popover?.title).toBe('Cara bermain')
  })

  it('has English for every sentence', () => {
    const indonesian = text('id')
    text('en').forEach((sentence, index) => expect(sentence).not.toBe(indonesian[index]))
  })

  it('keeps the earlier key, so returning players are not interrupted', () => {
    expect(HOME_TOUR_SEEN_KEY).toBe('ecosim_onboarding_done')
    expect(hasSeenHomeTour()).toBe(false)
    markHomeTourSeen()
    expect(window.localStorage.getItem(HOME_TOUR_SEEN_KEY)).toBe('1')
  })
})
