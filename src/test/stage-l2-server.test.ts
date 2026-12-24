// @vitest-environment node
/**
 * Server verification of level 2 in seasons, on an embedded Postgres, including
 * a parity check between the SQL replay and the TypeScript rules.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  L2_ACTIONS,
  L2_SERVER_DIFFICULTY,
  applyL2,
  blockForAttempt,
  endSeason,
  habitat,
  l2AttemptActions,
  startL2,
  type Block,
  type L2Level,
  type L2State,
} from '@/lib/gameplay/stage-l2'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const USER = '00000000-0000-0000-0000-000000000001'
const OTHER = '00000000-0000-0000-0000-000000000002'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  await db.exec(read('supabase/schema.sql'))
  await db.exec(`insert into auth.users values ('${USER}', 'a@example.com'), ('${OTHER}', 'b@example.com')`)
}, 60_000)

afterAll(async () => {
  await db?.close()
})

async function asUser<T>(sql: string, params: unknown[] = [], uid = USER): Promise<T[]> {
  await db.exec(`set role authenticated; set test.uid = '${uid}';`)
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

let counter = 0
/** An id whose logged block is the one asked for. */
function attemptId(block: Block) {
  for (;;) {
    const id = `30000000-0000-0000-0000-${(++counter).toString(16).padStart(12, '0')}`
    if (blockForAttempt(id) === block) return id
  }
}

const winFor = (block: Block) => [
  `patroli${block}`, 'asli', 'musim', `patroli${block}`, 'usaha', 'musim',
]

async function submit(
  fn: 'submit_stage_b' | 'submit_stage_l2',
  id: string,
  actions: string[],
  uid = USER
) {
  const [row] = await asUser<{ result: { outcome: string; progress: Record<string, unknown> | null } }>(
    `select public.${fn}($1, 'normal', $2, 60, 'completed') as result`,
    [id, actions],
    uid
  )
  return row.result
}

/** Every state the rules can reach, mid-game ones included. */
function reachable(level: L2Level, logged: Block): L2State[] {
  const seasons = (state: L2State, from = 0): L2State[] => [
    state,
    ...L2_ACTIONS.slice(from).flatMap((action, offset) => {
      const next = applyL2(state, action)
      return next === state ? [] : seasons(next, from + offset + 1)
    }),
  ]
  const first = seasons(startL2(level, logged))
  const second = first.flatMap((state) => seasons(endSeason(state)))
  return [...first, ...second, ...second.map(endSeason)]
}

describe('replay parity with the level 2 rules', () => {
  it.each([
    ['mudah', 1], ['normal', 2], ['sulit', 3],
  ] as const)('on %s with block %i logged', async (level, logged) => {
    const states = reachable(level, logged)
    const { rows } = await db.query<{ state: unknown }>(
      `select public.replay_stage_l2($1, $2, array(select jsonb_array_elements_text(plan))) as state
       from jsonb_array_elements($3::jsonb) with ordinality as t(plan, n) order by n`,
      [L2_SERVER_DIFFICULTY[level], logged, JSON.stringify(states.map(l2AttemptActions))]
    )

    expect(rows.map((row) => row.state)).toEqual(
      states.map((state) => ({
        habitat: habitat(state),
        seasons: state.history.length,
        coins: state.coins,
        forest: state.forest,
        age: state.age,
        livelihood: state.livelihood,
      }))
    )
  })
})

// These share the players' history, so order matters.
describe('submit_stage_l2', () => {
  it('judges the patrol by the block the attempt id gives', async () => {
    expect(await submit('submit_stage_l2', attemptId(2), winFor(1))).toEqual({
      outcome: 'abandoned',
      progress: null,
    })
  })

  it('refuses a win before level 1 is completed', async () => {
    await expect(submit('submit_stage_l2', attemptId(3), winFor(3))).rejects.toThrow(
      /must be completed first/
    )
  })

  it.each([
    ['an unknown action', ['cheat']],
    ['more money than the rules give', ['drone', 'patroli1', 'usaha', 'asli']],
    ['a second patrol in one season', ['patroli1', 'patroli2']],
    ['a third season', ['musim', 'musim', 'musim']],
  ])('rejects %s', async (_name, actions) => {
    await expect(submit('submit_stage_l2', attemptId(1), actions)).rejects.toThrow(/Invalid action/)
  })

  it('completes both levels and records the trees they planted', async () => {
    await submit('submit_stage_b', '40000000-0000-0000-0000-000000000001', [
      'tanam', 'edukasi', 'rain', 'angkut', 'ipal', 'rain',
    ])
    // The completion cooldown is measured from the previous result.
    await db.exec(`update public.mission_results set completed_at = now() - interval '1 hour'`)

    expect(await submit('submit_stage_l2', attemptId(1), winFor(1))).toMatchObject({
      outcome: 'completed',
      progress: { completed_levels: [1, 2], research_points: 650 },
    })
    const { rows } = await db.query<{ level: number; trees_planted: number }>(
      'select level, trees_planted from public.mission_results order by level'
    )
    expect(rows).toEqual([
      { level: 1, trees_planted: 50 },
      { level: 2, trees_planted: 100 },
    ])
    const [claim] = await asUser<{ ids: string[] }>('select public.claim_achievements() as ids')
    expect(claim.ids).toEqual(expect.arrayContaining(['tree-planter', 'forest-guardian']))
  })

  it('gives earlier level 1 wins their trees when the migration runs', async () => {
    await db.exec(`update public.mission_results set trees_planted = null where level = 1`)
    await db.exec(read('supabase/migrations/20270101000000_stage_b_level_two.sql'))

    const { rows } = await db.query<{ trees_planted: number }>(
      'select trees_planted from public.mission_results where level = 1'
    )
    expect(rows).toEqual([{ trees_planted: 50 }])
  })

  it.each([
    `select public.replay_stage_l2('normal', 1, '{musim}')`,
    `select public.record_mission_completion('west-java',2,0,100,100,100,999,99)`,
  ])('cannot be bypassed: %s', async (sql) => {
    await expect(asUser(sql)).rejects.toThrow(/permission denied/)
  })
})
