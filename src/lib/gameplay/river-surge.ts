/** What the river shows after a rain, and how high it stands as time passes. */
export type RiverSurge = {
  /** A new number starts the surge again. */
  id: number
  /** Trash is floating down the river. */
  trash: boolean
  /** The water carries soil from the bank. */
  muddy: boolean
}

export const SURGE_MS = 4200
const RISE_MS = 900
const FALL_MS = 1200

/** From 0 (normal) to 1 (highest): rises, stays, then goes down. */
export function surgeLevel(elapsed: number): number {
  if (elapsed <= 0 || elapsed >= SURGE_MS) return 0
  const t = Math.min(1, elapsed / RISE_MS, (SURGE_MS - elapsed) / FALL_MS)
  // Ease in and out.
  return t * t * (3 - 2 * t)
}
