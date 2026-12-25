// @vitest-environment node
/** What an outsider or a signed-in user can reach in the database. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const ani = id(1)
const guru = id(2)
const budi = id(3)

let db: PGlite

async function run<T = Record<string, unknown>>(role: 'anon' | 'authenticated' | 'service_role', sql: string, uid = '') {
  await db.exec(`set role ${role}; set test.uid = '${uid}';`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  await db.exec(readFileSync(resolve(process.cwd(), 'supabase/schema.sql'), 'utf8'))
  await db.exec(`insert into auth.users (id, email) values
    ('${ani}', 'a@example.com'), ('${guru}', 'g@example.com'), ('${budi}', 'b@example.com')`)
}, 60_000)

afterAll(() => db.close())

describe('database privileges', () => {
  it('has row level security on every table', async () => {
    const { rows } = await db.query(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity"
    )
    expect(rows).toEqual([])
  })

  it('gives no client a way to write to a table directly', async () => {
    const { rows } = await db.query(`
      select table_name, grantee, privilege_type from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('PUBLIC', 'anon', 'authenticated')
        and privilege_type <> 'SELECT'`)
    expect(rows).toEqual([])
  })

  it('lets a guest call only what guests need', async () => {
    const { rows } = await db.query<{ proname: string }>(`
      select proname from pg_proc
      where pronamespace = 'public'::regnamespace and prosecdef
        and prorettype <> 'trigger'::regtype
        and has_function_privilege('anon', oid, 'execute')
      order by proname`)
    expect(rows.map((row) => row.proname)).toEqual(['submit_feedback'])
  })

  it('keeps the old ways of finishing a mission closed', async () => {
    await expect(run('authenticated',
      `select public.submit_attempt('${id(9)}', 'west-java', 1, 'easy', array['plant_tree'], 1, 'completed')`, ani
    )).rejects.toThrow('permission denied')
    await expect(run('authenticated',
      "select public.complete_mission('west-java', 1, 0, 100, 100, 100, 1000, 100)", ani
    )).rejects.toThrow('permission denied')
  })
})

describe('limits against abuse', () => {
  it('stops one user from filling the attempt history', async () => {
    const insert = (n: number) => db.query(
      `insert into public.mission_attempts
         (id, user_id, region_id, level, difficulty, outcome, actions, final_state, duration_seconds)
       values ('${id(1000 + n)}', '${ani}', 'west-java', 1, 'normal', 'failed', array['rain'], '{}', 1)`)
    for (let n = 0; n < 150; n += 1) await insert(n)
    await expect(insert(150)).rejects.toThrow('rate limit')
  })

  it('caps feedback for a day', async () => {
    await db.exec(`insert into public.app_feedback (id, role, ease, fun, created_at)
      select gen_random_uuid(), 'student', 1, 1, now() - interval '2 hours'
      from generate_series(1, 500)`)
    await expect(run('anon', `select public.submit_feedback('${id(5)}', 'student', 2, 2)`))
      .rejects.toThrow('tomorrow')
  })

  it('locks a student account for longer each time the PIN is guessed wrong', async () => {
    await db.exec(`
      update public.profiles set role = 'teacher' where id = '${guru}';
      insert into public.schools (id, name) values ('${id(10)}', 'Sekolah');
      update public.profiles set school_id = '${id(10)}' where id = '${guru}';
      insert into public.classes (id, school_id, teacher_id, name)
        values ('${id(11)}', '${id(10)}', '${guru}', '7A');
      insert into public.class_codes (class_id, code) values ('${id(11)}', 'ABCDEF1234');`)
    const [{ made }] = await run<{ made: { pin: string } }>('service_role',
      `select public.register_student('${guru}', '${id(11)}', '${budi}', 'Budi') as made`)
    const wrong = made.pin === '000000' ? '111111' : '000000'
    const guess = () => run('service_role', `select public.verify_student_pin('ABCDEF1234', 1, '${wrong}')`)
    const minutes = async () => (await db.query<{ m: number }>(
      `select round(extract(epoch from locked_until - now()) / 60)::int as m
       from public.student_accounts where student_id = '${budi}'`)).rows[0].m
    const unlock = () => db.exec(`update public.student_accounts set locked_until = null`)

    for (const expected of [15, 30, 60]) {
      for (let n = 0; n < 5; n += 1) await guess()
      expect(await minutes()).toBe(expected)
      await unlock()
    }

    // A right PIN starts the count again.
    await run('service_role', `select public.verify_student_pin('ABCDEF1234', 1, '${made.pin}')`)
    for (let n = 0; n < 5; n += 1) await guess()
    expect(await minutes()).toBe(15)
  })
})
