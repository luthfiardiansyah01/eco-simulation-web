/**
 * The trees a player planted, as the map draws them. Size 0 is none and 1 is
 * grown. The sizes show progress in the game, not real growth rates.
 */
export type Grove = {
  tiles: readonly (readonly [row: number, col: number])[]
  size: number
}

const RIVER_BANK = [[5, 3], [4, 4], [5, 2], [6, 3], [4, 3]] as const
const BARE_LAND = [[6, 2], [6, 1], [5, 1], [7, 1], [6, 0], [5, 0]] as const

/** Level 1: young until it has stood through a rain. */
export function riverGrove(planted: boolean, rooted: boolean): Grove {
  return { tiles: RIVER_BANK, size: !planted ? 0 : rooted ? 1 : 0.45 }
}

/** Level 2: native trees take two seasons; fast ones are big at once. */
export function forestGrove(forest: 'bare' | 'asli' | 'cepat', age: number): Grove {
  const size = forest === 'bare' ? 0 : forest === 'cepat' ? 0.9 : [0.45, 0.75, 1.1][Math.min(age, 2)]
  return { tiles: BARE_LAND, size }
}
