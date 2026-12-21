import { describe, expect, it } from 'vitest'
import { SIM_EPOCH_MS } from '@/lib/flood/config'
import { formatWibFull, simClockLabel } from '@/components/flood/flood-ui'

describe('simulation clock', () => {
  it('writes timestamps in WIB (UTC+7)', () => {
    // 08:25 UTC on Monday 21 Dec 2026 is 15.25 WIB.
    expect(formatWibFull(Date.UTC(2026, 11, 21, 8, 25))).toBe('Sen 21 Des, 15.25')
    // Crossing midnight WIB rolls the date.
    expect(formatWibFull(Date.UTC(2026, 11, 21, 17, 30))).toBe('Sel 22 Des, 00.30')
  })

  it('starts at the moment the page opened and advances with the simulation', () => {
    const start = Date.UTC(2026, 11, 21, 8, 25)
    expect(simClockLabel(SIM_EPOCH_MS, start)).toBe('Sen 21 Des, 15.25 WIB')
    expect(simClockLabel(SIM_EPOCH_MS + 95 * 60_000, start)).toBe('Sen 21 Des, 17.00 WIB')
  })

  it('shows a dash before the client start is known, never an old date', () => {
    expect(simClockLabel(SIM_EPOCH_MS, null)).toBe('—')
  })
})
