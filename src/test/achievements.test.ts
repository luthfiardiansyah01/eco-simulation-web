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
  await db.exec(`insert into auth.users (id, email) values ('${ani}', 'a@example.com')`)
}, 60_000)

afterAll(() => db.close())

describe('server achievements', () => {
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
      ...Array(12).fill('clean_waste'),
      ...Array(2).fill('build_filter'),
      ...Array(27).fill('plant_tree'),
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
      { metric: 'pollution', from: 78, to: 73 },
      { metric: 'fishPopulation', from: 18, to: 21 },
    ])
    expect(describeChanges(start, applyAction(start, 'scan_water', 'x', 50, 0).status)).toEqual([])
  })
})
