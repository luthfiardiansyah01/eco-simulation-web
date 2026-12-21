import type { Translator } from '@/lib/i18n'
import type { AlertLevel } from '@/lib/flood/types'

export const LEVEL_COLOR: Record<AlertLevel, string> = {
  normal: '#4ade80',
  waspada: '#fbbf24',
  siaga: '#fb923c',
  awas: '#f87171',
}

/**
 * A symbol next to the colour, so the level never depends on colour alone.
 */
export const LEVEL_SYMBOL: Record<AlertLevel, string> = {
  normal: '✓',
  waspada: '!',
  siaga: '!!',
  awas: '!!!',
}

export function formatDuration(minutes: number, t: Translator): string {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours === 0) return t('{minutes} menit', { minutes: rest })
  if (rest === 0) return t('{hours} jam', { hours })
  return t('{hours} jam {minutes} menit', { hours, minutes: rest })
}

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** Simulated clock, read in UTC so it is the same on every device. */
export function formatSimClock(timestamp: number): string {
  const d = new Date(timestamp)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}.${mm}`
}

/** A real timestamp as HH.mm in Western Indonesia Time (UTC+7). */
export function formatWib(timestamp: number): string {
  const d = new Date(timestamp + 7 * 60 * 60_000)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}.${mm}`
}
