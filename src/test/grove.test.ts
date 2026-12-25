import { describe, expect, it } from 'vitest'
import { forestGrove, riverGrove } from '@/lib/gameplay/grove'
import { tween } from '@/lib/tween'

describe('planted trees on the map', () => {
  it('are young until they have stood through a rain', () => {
    expect(riverGrove(false, false).size).toBe(0)
    expect(riverGrove(true, false).size).toBeLessThan(riverGrove(true, true).size)
  })

  it('show that native trees need two seasons and fast ones do not', () => {
    const native = [0, 1, 2].map((age) => forestGrove('asli', age).size)
    expect(native).toEqual([...native].sort())
    expect(forestGrove('cepat', 0).size).toBeGreaterThan(native[0])
    expect(forestGrove('bare', 0).size).toBe(0)
  })
})

describe('tween', () => {
  it('starts, moves and ends on the given numbers', () => {
    expect(tween(10, 40, -5, 100)).toBe(10)
    expect(tween(10, 40, 50, 100)).toBeGreaterThan(25)
    expect(tween(10, 40, 500, 100)).toBe(40)
    expect(tween(40, 10, 100, 100)).toBe(10)
  })
})
