/** A value moving smoothly from one number to another. */
export function tween(from: number, to: number, elapsed: number, duration: number): number {
  const t = Math.max(0, Math.min(1, elapsed / duration))
  // Fast at first, settling at the end.
  return from + (to - from) * (1 - (1 - t) ** 3)
}
