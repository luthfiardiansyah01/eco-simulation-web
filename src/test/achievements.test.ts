// @vitest-environment node
/** Achievements come from server data; cause and effect text matches the rules. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MISSIONS } from '@/data/regions'
import { ACTION_COSTS, applyAction } from '@/lib/gameplay/actions'
import { getStartingStatus } from '@/lib/gameplay/difficulty'
import { ACTION_CAUSES, describeChanges } from '@/lib/gameplay/effects'
import type { GameAction } from '@/types'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const ani = '00000000-0000-0000-0000-000000000001'

let db: PGlite

async function run<T = Record<string, unknown>>(uid: string | null, sql: string) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; set test.uid = '${uid ?? ''}';`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

const claim = async () =>
  (await run<{ ids: string[] }>(ani, 'select public.claim_achievements() as ids'))[0].ids.sort()

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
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
  await db.exec(`insert into auth.users (id, email) values ('${ani}', 'a@example.com')`)
}, 60_000)

afterAll(() => db.close())

describe('lead researcher migration', () => {
  const finisher = '00000000-0000-0000-0000-000000000002'

  it('grants it to players who had already finished both missions', async () => {
    await db.exec(`
      insert into auth.users (id, email) values ('${finisher}', 'b@example.com');
      insert into public.user_progress (user_id, region_id, research_points)
      values ('${finisher}', 'west-java', 650);
    `)

    const migration = read('supabase/migrations/20270102000000_reachable_lead_researcher.sql')
    await db.exec(migration)
    await db.exec(migration)

    const { rows } = await db.query(
      `select achievement_id from public.user_achievements where user_id = '${finisher}'`
    )
    expect(rows).toEqual([{ achievement_id: 'lead-researcher' }])
  })
})

describe('server achievements', () => {
  it('asks for no more points or missions than the game offers', async () => {
    const { rows } = await db.query<{ type: string; value: number }>(
      'select condition_type as type, condition_value as value from public.achievements'
    )
    const points = MISSIONS.reduce((sum, mission) => sum + mission.researchPoints, 0)

    for (const { type, value } of rows) {
      if (type === 'research_points') expect(value).toBeLessThanOrEqual(points)
      if (type === 'missions_completed') expect(value).toBeLessThanOrEqual(MISSIONS.length)
    }
  })

  it('cannot be inserted by the player', async () => {
    await expect(
      run(ani, `insert into public.user_achievements (user_id, achievement_id)
                values ('${ani}', 'lead-researcher')`)
    ).rejects.toThrow('permission denied')
    await expect(run(null, 'select public.claim_achievements()')).rejects.toThrow('permission denied')
  })

  it('are not granted before anything is earned', async () => {
    expect(await claim()).toEqual([])
  })

  it('are granted once, from the completed mission', async () => {
    const actions = [
      ...Array(5).fill('clean_waste'),
      ...Array(3).fill('plant_tree'),
    ]
    await run(ani, `select public.submit_attempt(gen_random_uuid(), 'west-java', 1, 'normal',
      '{${actions.join(',')}}', 60, 'completed')`)

    expect(await claim()).toEqual(['clean-river', 'first-mission', 'researcher', 'tree-planter'])
    expect(await claim()).toEqual([])
  })
})

describe('cause and effect', () => {
  const start = getStartingStatus(MISSIONS[0], 'normal')

  it('explains every action that costs something', () => {
    const costly = (Object.keys(ACTION_COSTS) as GameAction[]).filter(
      (action) => Object.keys(ACTION_COSTS[action]).length > 0
    )
    expect(Object.keys(ACTION_CAUSES).sort()).toEqual(costly.sort())
  })

  it('lists only what changed', () => {
    const after = applyAction(start, 'clean_waste', 'x', 50, 0).status
    expect(describeChanges(start, after)).toEqual([
      { metric: 'pollution', from: 78, to: 63 },
      { metric: 'fishPopulation', from: 18, to: 27 },
    ])
    expect(describeChanges(start, applyAction(start, 'scan_water', 'x', 50, 0).status)).toEqual([])
  })
})
