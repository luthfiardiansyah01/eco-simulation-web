import { useRef, useSyncExternalStore } from 'react'
import type { Translator } from '@/lib/i18n'
import { SIM_EPOCH_MS } from '@/lib/flood/config'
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
const WIB_OFFSET_MS = 7 * 60 * 60_000

/** Day, date and time in WIB, e.g. "Sen 21 Des, 15.25". */
export function formatWibFull(timestamp: number): string {
  const d = new Date(timestamp + WIB_OFFSET_MS)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}.${mm}`
}

/**
 * The simulation runs on a virtual clock. To the reader it starts at the
 * moment the page was opened and moves forward with the simulation, so the
 * demo never shows an old date.
 */
export function simClockLabel(
  virtualTimestamp: number,
  clockStartMs: number | null
): string {
  if (clockStartMs === null) return '—'
  return `${formatWibFull(clockStartMs + (virtualTimestamp - SIM_EPOCH_MS))} WIB`
}

/**
 * The time this component was mounted, read on the client only. The server
 * render gets `null`, so the text never differs between server and browser.
 * It is per mount, so coming back to the page later starts from "now" again.
 */
export function useClientStartMs(): number | null {
  const startRef = useRef<number | null>(null)
  return useSyncExternalStore(
    () => () => {},
    () => (startRef.current ??= Date.now()),
    () => null
  )
}

/** A real timestamp as HH.mm in Western Indonesia Time (UTC+7). */
export function formatWib(timestamp: number): string {
  const d = new Date(timestamp + 7 * 60 * 60_000)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}.${mm}`
}
