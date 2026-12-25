// @vitest-environment node
/**
 * Server verification of mission attempts, on an embedded Postgres. Includes a
 * parity check between the SQL replay and the TypeScript game engine.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MISSIONS } from '@/data/regions'
import { ACTION_COSTS, applyAction, canAfford } from '@/lib/gameplay/actions'
import { DIFFICULTY_ORDER, getStartingStatus } from '@/lib/gameplay/difficulty'
import type { GameAction } from '@/types'
import { STEP_MISSIONS } from './legacy-mission'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const USER = '00000000-0000-0000-0000-000000000001'
const ALL_ACTIONS = Object.keys(ACTION_COSTS) as GameAction[]
const WIN_LEVEL_ONE: GameAction[] = [
  ...Array<GameAction>(5).fill('clean_waste'),
  ...Array<GameAction>(3).fill('plant_tree'),
]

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
  // Closed to users since the security audit; its replay rules are still tested.
  await db.exec('grant execute on function public.submit_attempt(uuid, text, integer, text, text[], integer, text) to authenticated')
  await db.exec(read('supabase/migrations/20261225000000_mission_attempts.sql'))
  await db.exec(read('supabase/migrations/20261230000000_bigger_action_steps.sql'))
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
const attemptId = () => `10000000-0000-0000-0000-${String(++counter).padStart(12, '0')}`

async function submit(
  actions: string[],
  { id = attemptId(), level = 1, reason = 'completed' } = {}
) {
  const [row] = await asUser<{ result: { outcome: string; progress: { research_points: number } | null } }>(
    `select public.submit_attempt($1, 'west-java', $2, 'normal', $3, 60, $4) as result`,
    [id, level, actions, reason]
  )
  return row.result
}

const attempts = async () =>
  (await db.query<{ outcome: string }>('select outcome from public.mission_attempts')).rows.map(
    (row) => row.outcome
  )

describe('replay parity with the game engine', () => {
  it('keeps the mission catalog in sync with the app', async () => {
    const { rows } = await db.query<Record<string, unknown>>(
      'select * from public.mission_catalog order by region_id, level'
    )
    expect(rows).toHaveLength(MISSIONS.length)
    for (const mission of STEP_MISSIONS) {
      const row = rows.find((r) => r.region_id === mission.regionId && r.level === mission.level)
      const target = (metric: string) =>
        mission.objectives.find((o) => o.metric === metric)?.target ?? null
      expect(row).toMatchObject({
        research_points: mission.researchPoints,
        starting_credits: mission.startingCredits,
        starting_energy: mission.startingEnergy,
        pollution_max: target('pollution'),
        biodiversity_min: target('biodiversity'),
        water_quality_min: target('waterQuality'),
        fish_population_min: target('fishPopulation'),
        trees_min: target('trees'),
        drones_min: target('drones'),
      })
    }
  })

  const cases = MISSIONS.flatMap((mission) =>
    DIFFICULTY_ORDER.map((difficulty) => [mission.level, difficulty, mission] as const)
  )

  it.each(cases)('level %i on %s', async (level, difficulty, mission) => {
    // Seeded, so a failure can be reproduced.
    let seed = level * 1000 + difficulty.length
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647

    for (let run = 0; run < 10; run += 1) {
      let status = getStartingStatus(mission, difficulty)
      const actions: GameAction[] = []
      // A favourite action per run reaches the floors, caps and empty budgets.
      const favourite = ALL_ACTIONS[run % ALL_ACTIONS.length]
      for (let step = 0; step < 200; step += 1) {
        const action = random() < 0.6 ? favourite : ALL_ACTIONS[Math.floor(random() * ALL_ACTIONS.length)]
        if (!canAfford(ACTION_COSTS[action], status)) continue
        status = applyAction(status, action, action, 0, 0).status
        actions.push(action)
      }

      const { rows } = await db.query<{ state: unknown }>(
        'select public.replay_mission($1, $2, $3, $4) as state',
        [mission.regionId, level, difficulty, actions]
      )
      expect(rows[0].state).toEqual(status)
    }
  })
})

// These share one player's history, so order matters.
describe('submit_attempt', () => {
  it('records an unfinished run without progress, whatever the client claims', async () => {
    expect(await submit(['clean_waste'])).toEqual({ outcome: 'abandoned', progress: null })
    expect(await submit(['clean_waste'], { reason: 'failed' })).toMatchObject({ outcome: 'failed' })
    expect(await attempts()).toEqual(['abandoned', 'failed'])
  })

  it.each([
    ['an unknown action', ['cheat'], /Invalid action/],
    ['an unaffordable sequence', Array(20).fill('build_filter'), /not affordable/],
    ['an empty list', [], /Invalid attempt/],
    ['an oversized list', Array(1001).fill('open_map'), /Invalid attempt/],
  ])('rejects %s', async (_name, actions, message) => {
    await expect(submit(actions as string[])).rejects.toThrow(message)
  })

  it('requires the earlier level and records nothing when refused', async () => {
    const levelTwo = [...Array(8).fill('plant_tree'), 'deploy_drone', 'deploy_drone']
    await expect(submit(levelTwo, { level: 2 })).rejects.toThrow(/must be completed first/)
    expect(await attempts()).toHaveLength(2)
  })

  it('saves a verified completion once, even when retried', async () => {
    const id = attemptId()
    for (let i = 0; i < 2; i += 1) {
      expect(await submit(WIN_LEVEL_ONE, { id })).toMatchObject({
        outcome: 'completed',
        progress: { research_points: 250 },
      })
    }
    expect(await attempts()).toEqual(['abandoned', 'failed', 'completed'])
  })

  it.each([
    `select public.complete_mission('west-java',1,0,100,100,100,999,99)`,
    `select public.replay_mission('west-java',1,'normal','{open_map}')`,
    `insert into public.mission_attempts (id) values (gen_random_uuid())`,
    `delete from public.mission_attempts`,
  ])('cannot be bypassed: %s', async (sql) => {
    await expect(asUser(sql)).rejects.toThrow(/permission denied/)
  })
})
