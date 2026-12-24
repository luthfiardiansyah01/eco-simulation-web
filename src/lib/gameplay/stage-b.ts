import type { Difficulty } from './difficulty'

/**
 * Rules of the Stage B level 1 prototype: plan with limited coins, let it rain,
 * see what each choice caused, then plan once more. The server replays a plan with
 * replay_stage_b(), which mirrors this file. The numbers are game balance, not
 * measurements.
 */
export type StageBAction = 'angkut' | 'edukasi' | 'ipal' | 'tanam' | 'aerator'
export type StageBLevel = 'mudah' | 'normal' | 'sulit'

export const STAGE_B_ACTIONS: StageBAction[] = ['angkut', 'edukasi', 'ipal', 'tanam', 'aerator']
export const ROUNDS = 2
export const WATER_TARGET = 80

export const ACTION_COST: Record<StageBAction, number> = {
  angkut: 2,
  edukasi: 2,
  ipal: 3,
  tanam: 2,
  aerator: 2,
}

/** Coins received at the start of each round. Unspent coins carry over. */
export const INCOME: Record<StageBLevel, readonly number[]> = {
  mudah: [6, 6],
  normal: [5, 5],
  sulit: [4, 5],
}

export type StageBState = {
  level: StageBLevel
  coins: number
  /** The three pollution sources that lower water quality. */
  waste: boolean
  sewage: boolean
  erosion: boolean
  educated: boolean
  planted: boolean
  /** Planted before the last rain, so the roots hold the soil at the next one. */
  rooted: boolean
  aerated: boolean
  /** Actions of each finished round. */
  history: StageBAction[][]
  /** Actions of the round being planned. */
  current: StageBAction[]
}

export function startState(level: StageBLevel): StageBState {
  return {
    level,
    coins: INCOME[level][0],
    waste: true,
    sewage: true,
    erosion: true,
    educated: false,
    planted: false,
    rooted: false,
    aerated: false,
    history: [],
    current: [],
  }
}

export function waterQuality(state: StageBState): number {
  return 100 - (5 + (state.waste ? 35 : 0) + (state.sewage ? 30 : 0) + (state.erosion ? 20 : 0))
}

export const isFinished = (state: StageBState) => state.history.length >= ROUNDS
export const isWon = (state: StageBState) => isFinished(state) && waterQuality(state) >= WATER_TARGET

/** Why an action cannot be taken now, or null when it can. */
export function blockedReason(state: StageBState, action: StageBAction): 'done' | 'coins' | null {
  const done =
    (action === 'angkut' && !state.waste) ||
    (action === 'edukasi' && state.educated) ||
    (action === 'ipal' && !state.sewage) ||
    (action === 'tanam' && state.planted) ||
    (action === 'aerator' && state.aerated)
  if (done) return 'done'
  return ACTION_COST[action] > state.coins ? 'coins' : null
}

export function applyAction(state: StageBState, action: StageBAction): StageBState {
  if (isFinished(state) || blockedReason(state, action)) return state

  const next = {
    ...state,
    coins: state.coins - ACTION_COST[action],
    current: [...state.current, action],
  }
  if (action === 'angkut') next.waste = false
  if (action === 'edukasi') next.educated = true
  if (action === 'ipal') next.sewage = false
  if (action === 'tanam') next.planted = true
  if (action === 'aerator') next.aerated = true
  return next
}

/** End the round: rubbish returns without education, and only rooted trees hold the bank. */
export function rain(state: StageBState): StageBState {
  if (isFinished(state)) return state

  const history = [...state.history, state.current]
  return {
    ...state,
    waste: state.waste || !state.educated,
    erosion: !state.rooted,
    rooted: state.planted,
    aerated: false,
    coins: state.coins + (INCOME[state.level][history.length] ?? 0),
    history,
    current: [],
  }
}

/** The plan as the server replays it: 'rain' closes each round. */
export function attemptActions(state: StageBState): (StageBAction | 'rain')[] {
  return [...state.history.flatMap((round) => [...round, 'rain' as const]), ...state.current]
}

/** The database stores difficulty under the names the rest of the game uses. */
export const SERVER_DIFFICULTY: Record<StageBLevel, Difficulty> = {
  mudah: 'easy',
  normal: 'normal',
  sulit: 'hard',
}

/** Short cause-and-effect sentences for the rain that turned `before` into `after`. */
export function rainReport(before: StageBState, after: StageBState): string[] {
  const lines = [
    after.waste
      ? before.waste
        ? 'Sampah yang menumpuk hanyut ke sungai.'
        : 'Sampah kembali lagi: warga masih membuangnya ke sungai.'
      : 'Sampah tidak kembali karena warga tidak lagi membuangnya ke sungai.',
    after.sewage
      ? 'Air sabun dan limbah dapur masih mengalir ke sungai.'
      : 'Limbah rumah diolah dulu sebelum masuk ke sungai.',
    after.erosion
      ? after.planted
        ? 'Pohon masih muda, akarnya belum kuat menahan tanah. Air menjadi cokelat.'
        : 'Tanah tebing tergerus hujan. Air menjadi cokelat.'
      : 'Akar pohon menahan tanah tebing. Air tidak lagi cokelat.',
  ]
  if (before.aerated) lines.push('Aerator hanya membantu sebentar: ikan kekurangan oksigen lagi.')
  return lines
}
