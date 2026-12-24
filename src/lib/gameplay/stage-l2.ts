import type { Difficulty } from './difficulty'

/**
 * Rules of mission level 2: two seasons of finding out, protecting and
 * restoring a forest. One of three blocks is being logged, and only the drone
 * shows which. The server replays a plan with replay_stage_l2(), which mirrors
 * this file. The numbers are game balance, not measurements.
 */
export type L2Action = 'drone' | 'patroli1' | 'patroli2' | 'patroli3' | 'usaha' | 'asli' | 'cepat'
export type L2Level = 'mudah' | 'normal' | 'sulit'
export type Block = 1 | 2 | 3

export const L2_ACTIONS: L2Action[] = ['drone', 'patroli1', 'patroli2', 'patroli3', 'usaha', 'asli', 'cepat']
export const BLOCK_NAMES: Record<Block, string> = { 1: 'Blok Mata Air', 2: 'Blok Bukit', 3: 'Blok Lembah' }
export const SEASONS = 2
export const HABITAT_TARGET = 80

export const L2_COST: Record<L2Action, number> = {
  drone: 1,
  patroli1: 2,
  patroli2: 2,
  patroli3: 2,
  usaha: 3,
  asli: 3,
  cepat: 2,
}

/** Coins received at the start of each season. Unspent coins carry over. */
export const L2_INCOME: Record<L2Level, readonly number[]> = {
  mudah: [9, 6],
  normal: [8, 6],
  sulit: [6, 5],
}

export type L2State = {
  level: L2Level
  /** The block being logged. Hidden from the player until mapped or a season ends. */
  logged: Block
  coins: number
  mapped: boolean
  /** Residents have another livelihood. Logging stops from the season after. */
  livelihood: boolean
  forest: 'bare' | 'asli' | 'cepat'
  /** Seasons the planted trees have survived. */
  age: number
  history: L2Action[][]
  current: L2Action[]
}

export function startL2(level: L2Level, logged: Block): L2State {
  return {
    level,
    logged,
    coins: L2_INCOME[level][0],
    mapped: false,
    livelihood: false,
    forest: 'bare',
    age: 0,
    history: [],
    current: [],
  }
}

export function habitat(state: L2State): number {
  const land =
    state.forest === 'asli' ? (state.age >= 2 ? 0 : 25) : state.forest === 'cepat' ? 20 : 30
  return 95 - (state.livelihood ? 0 : 35) - land
}

export const isL2Finished = (state: L2State) => state.history.length >= SEASONS
export const isL2Won = (state: L2State) => isL2Finished(state) && habitat(state) >= HABITAT_TARGET

export const patrolledBlock = (actions: L2Action[]): Block | null => {
  const patrol = actions.find((action) => action.startsWith('patroli'))
  return patrol ? (Number(patrol.slice(-1)) as Block) : null
}

/** Why an action cannot be taken now, or null when it can. */
export function l2Blocked(state: L2State, action: L2Action): 'done' | 'coins' | null {
  const done =
    (action === 'drone' && state.mapped) ||
    (action === 'usaha' && state.livelihood) ||
    ((action === 'asli' || action === 'cepat') && state.forest !== 'bare') ||
    // One patrol team: one block a season.
    (action.startsWith('patroli') && patrolledBlock(state.current) !== null)
  if (done) return 'done'
  return L2_COST[action] > state.coins ? 'coins' : null
}

export function applyL2(state: L2State, action: L2Action): L2State {
  if (isL2Finished(state) || l2Blocked(state, action)) return state

  const next = {
    ...state,
    coins: state.coins - L2_COST[action],
    current: [...state.current, action],
  }
  if (action === 'drone') next.mapped = true
  if (action === 'usaha') next.livelihood = true
  if (action === 'asli' || action === 'cepat') {
    next.forest = action
    next.age = 0
  }
  return next
}

/** Logging is held off by a patrol in the right block, or by last season's livelihood work. */
function isProtected(state: L2State): boolean {
  return (
    patrolledBlock(state.current) === state.logged ||
    state.history.some((season) => season.includes('usaha'))
  )
}

export function endSeason(state: L2State): L2State {
  if (isL2Finished(state)) return state

  const safe = isProtected(state)
  const history = [...state.history, state.current]
  return {
    ...state,
    forest: safe ? state.forest : 'bare',
    age: safe && state.forest !== 'bare' ? state.age + 1 : 0,
    coins: state.coins + (L2_INCOME[state.level][history.length] ?? 0),
    history,
    current: [],
  }
}

/** The logged block follows from the attempt id, so the server can tell too. */
export const blockForAttempt = (id: string) => (1 + (parseInt(id.slice(-2), 16) % 3)) as Block

/** The plan as the server replays it: 'musim' closes each season. */
export function l2AttemptActions(state: L2State): (L2Action | 'musim')[] {
  return [...state.history.flatMap((season) => [...season, 'musim' as const]), ...state.current]
}

/** The database stores difficulty under the names the rest of the game uses. */
export const L2_SERVER_DIFFICULTY: Record<L2Level, Difficulty> = {
  mudah: 'easy',
  normal: 'normal',
  sulit: 'hard',
}

/** A sentence to translate, with the block it names if any. */
export type ReportLine = { text: string; block?: Block }

/** What happened in the season that turned `before` into `after`. */
export function seasonReport(before: L2State, after: L2State): ReportLine[] {
  const block = before.logged
  const patrol = patrolledBlock(before.current)
  const lines: ReportLine[] = []

  if (before.history.some((season) => season.includes('usaha'))) {
    lines.push({ text: 'Warga sudah punya usaha lain. Tidak ada lagi pembalakan.' })
  } else if (patrol === block) {
    lines.push({ text: 'Patrolimu tepat di {block}. Pembalakan terhenti, tetapi hanya untuk musim ini.', block })
  } else if (patrol) {
    lines.push({ text: 'Patrolimu ada di blok yang salah. Pembalakan terjadi di {block}.', block })
  } else {
    lines.push({ text: 'Tidak ada patroli. Pembalakan berlanjut di {block}.', block })
  }

  if (before.forest !== 'bare' && after.forest === 'bare') {
    lines.push({ text: 'Bibit yang tidak dijaga ikut ditebang.' })
  } else if (after.forest === 'asli') {
    lines.push({
      text:
        after.age >= 2
          ? 'Pohon asli sudah tumbuh dan satwa mulai kembali.'
          : 'Pohon asli masih muda. Satwa belum bisa tinggal di sana.',
    })
  } else if (after.forest === 'cepat') {
    lines.push({ text: 'Hutan tampak hijau, tetapi satwa tidak menemukan makanan di pohon cepat tumbuh.' })
  } else {
    lines.push({ text: 'Lahan masih gundul.' })
  }

  if (before.current.includes('usaha')) {
    lines.push({ text: 'Warga mulai beralih usaha. Pengaruhnya terasa mulai musim depan.' })
  }
  return lines
}
