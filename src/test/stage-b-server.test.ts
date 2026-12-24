// @vitest-environment node
/**
 * Server verification of the level 1 game with rounds, on an embedded Postgres,
 * including a parity check between the SQL replay and the TypeScript rules.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  SERVER_DIFFICULTY,
  STAGE_B_ACTIONS,
  applyAction,
  attemptActions,
  rain,
  startState,
  waterQuality,
  type StageBLevel,
  type StageBState,
} from '@/lib/gameplay/stage-b'

const USER = '00000000-0000-0000-0000-000000000001'
const WIN = ['tanam', 'edukasi', 'rain', 'angkut', 'ipal', 'rain']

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
  await db.exec(readFileSync(resolve(process.cwd(), 'supabase/schema.sql'), 'utf8'))
  await db.exec(`insert into auth.users values ('${USER}', 'a@example.com')`)
}, 60_000)

afterAll(async () => {
  await db?.close()
})

async function asUser<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`set role authenticated; set test.uid = '${USER}';`)
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

let counter = 0
const attemptId = () => `20000000-0000-0000-0000-${String(++counter).padStart(12, '0')}`

async function submit(actions: string[], { id = attemptId(), reason = 'completed' } = {}) {
  const [row] = await asUser<{ result: { outcome: string; progress: Record<string, unknown> | null } }>(
    `select public.submit_stage_b($1, 'normal', $2, 60, $3) as result`,
    [id, actions, reason]
  )
  return row.result
}

/** Every state the rules can reach, mid-game ones included. */
function reachable(level: StageBLevel): StageBState[] {
  const rounds = (state: StageBState, from = 0): StageBState[] => [
    state,
    ...STAGE_B_ACTIONS.slice(from).flatMap((action, offset) => {
      const next = applyAction(state, action)
      return next === state ? [] : rounds(next, from + offset + 1)
    }),
  ]
  const first = rounds(startState(level))
  const second = first.flatMap((state) => rounds(rain(state)))
  return [...first, ...second, ...second.map(rain)]
}

describe('replay parity with the stage B rules', () => {
  it.each(['mudah', 'normal', 'sulit'] as const)('on %s', async (level) => {
    const states = reachable(level)
    const { rows } = await db.query<{ state: unknown }>(
      `select public.replay_stage_b($1, array(select jsonb_array_elements_text(plan))) as state
       from jsonb_array_elements($2::jsonb) with ordinality as t(plan, n) order by n`,
      [SERVER_DIFFICULTY[level], JSON.stringify(states.map(attemptActions))]
    )

    expect(rows.map((row) => row.state)).toEqual(
      states.map((state) => ({
        waterQuality: waterQuality(state),
        rounds: state.history.length,
        coins: state.coins,
        waste: state.waste,
        sewage: state.sewage,
        erosion: state.erosion,
      }))
    )
  })
})

// These share one player's history, so order matters.
describe('submit_stage_b', () => {
  it('records an unfinished or lost game without progress, whatever the client claims', async () => {
    expect(await submit(['angkut'])).toEqual({ outcome: 'abandoned', progress: null })
    expect(await submit(['angkut', 'rain', 'rain'], { reason: 'failed' })).toEqual({
      outcome: 'failed',
      progress: null,
    })
  })

  it.each([
    ['an unknown action', ['cheat']],
    ['more money than the rules give', ['ipal', 'tanam', 'edukasi']],
    ['a third round', ['rain', 'rain', 'rain']],
    ['an action after the game', ['rain', 'rain', 'ipal']],
    ['a repeated one-off action', ['tanam', 'rain', 'tanam']],
  ])('rejects %s', async (_name, actions) => {
    await expect(submit(actions)).rejects.toThrow(/Invalid action/)
  })

  it('completes level 1 once, with the normal reward', async () => {
    const id = attemptId()
    for (let i = 0; i < 2; i += 1) {
      expect(await submit(WIN, { id })).toMatchObject({
        outcome: 'completed',
        progress: { research_points: 250, completed_levels: [1] },
      })
    }
    const { rows } = await db.query<{ water_quality_final: number; pollution_final: number }>(
      'select water_quality_final, pollution_final from public.mission_results'
    )
    expect(rows).toEqual([{ water_quality_final: 95, pollution_final: 5 }])
    const attempts = await db.query<{ outcome: string }>(
      'select outcome from public.mission_attempts order by id'
    )
    expect(attempts.rows.map((row) => row.outcome)).toEqual(['abandoned', 'failed', 'completed'])
  })

  it.each([
    `select public.record_mission_completion('west-java',1,0,100,100,100,999,99)`,
    `select public.complete_mission('west-java',1,0,100,100,100,999,99)`,
    `select public.replay_stage_b('normal','{rain}')`,
  ])('cannot be bypassed: %s', async (sql) => {
    await expect(asUser(sql)).rejects.toThrow(/permission denied/)
  })
})
