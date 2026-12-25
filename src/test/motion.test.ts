import { afterEach, describe, expect, it, vi } from 'vitest'
import { motionReduced, subscribeMotion } from '@/lib/motion'

afterEach(() => {
  delete document.documentElement.dataset.motion
  vi.unstubAllGlobals()
})

describe('reduced motion', () => {
  it('follows the in-app setting', () => {
    expect(motionReduced()).toBe(false)
    document.documentElement.dataset.motion = 'reduce'
    expect(motionReduced()).toBe(true)
  })

  it('follows the device setting', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(motionReduced()).toBe(true)
  })

  it('tells subscribers when the setting changes', async () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeMotion(onChange)
    document.documentElement.dataset.motion = 'reduce'
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    unsubscribe()
  })
})
