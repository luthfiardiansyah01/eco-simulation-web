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
