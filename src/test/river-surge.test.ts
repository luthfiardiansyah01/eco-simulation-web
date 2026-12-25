import { describe, expect, it } from 'vitest'
import { SURGE_MS, surgeLevel } from '@/lib/gameplay/river-surge'

describe('river surge', () => {
  it('is calm before and after', () => {
    expect(surgeLevel(0)).toBe(0)
    expect(surgeLevel(-50)).toBe(0)
    expect(surgeLevel(SURGE_MS)).toBe(0)
  })

  it('rises, stays at the top, then goes down', () => {
    expect(surgeLevel(450)).toBeCloseTo(0.5)
    expect(surgeLevel(2000)).toBe(1)
    expect(surgeLevel(SURGE_MS - 600)).toBeCloseTo(0.5)
  })
})
