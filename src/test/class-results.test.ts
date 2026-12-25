// @vitest-environment node
/** What a teacher may read about a class, and how it is exported. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { summarize, toCsv, type MissionResult } from '@/lib/teacher/results'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const [guru, otherGuru, ani, budi, outsider] = [1, 2, 3, 4, 5].map(id)

let db: PGlite
let classId: string

async function run<T = Record<string, unknown>>(uid: string | null, sql: string) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; set test.uid = '${uid ?? ''}';`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

const results = async (uid: string | null) =>
  (await run<{ r: MissionResult[] }>(uid, `select public.class_results('${classId}') as r`))[0].r

const quiz = (uid: string, n: number, answers: string) =>
  run(uid, `select public.submit_quiz('${id(n)}', 'west-java', 1, '${answers}')`)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  await db.exec(read('supabase/schema.sql'))
  // Closed to users since the security audit; its replay rules are still tested.
  await db.exec('grant execute on function public.submit_attempt(uuid, text, integer, text, text[], integer, text) to authenticated')
  for (const user of [guru, otherGuru, ani, budi, outsider]) {
    await db.exec(`insert into auth.users (id, email) values ('${user}', '${user}@x.invalid')`)
  }
  await db.exec(`
    insert into public.schools (id, name)
      values ('aaaaaaaa-0000-0000-0000-000000000000', 'SMP A');
    update public.profiles set role = 'teacher', school_id = 'aaaaaaaa-0000-0000-0000-000000000000'
      where id in ('${guru}', '${otherGuru}');
  `)
  classId = (await run<{ c: string }>(guru, `select public.create_class('7A') as c`))[0].c
  const [{ code }] = await run<{ code: string }>(guru, 'select code from public.class_codes')
  await run(ani, `select public.join_class('${code}')`)
  await run(budi, `select public.join_class('${code}')`)

  const actions = [
    ...Array(5).fill('clean_waste'),
    ...Array(3).fill('plant_tree'),
  ]
  await run(ani, `select public.submit_attempt('${id(100)}', 'west-java', 1, 'normal',
    '{clean_waste}', 5, 'abandoned')`)
  await run(ani, `select public.submit_attempt('${id(101)}', 'west-java', 1, 'normal',
    '{${actions.join(',')}}', 60, 'completed')`)
  await quiz(ani, 200, '{1,0,1}')
  await quiz(ani, 201, '{1,2,0}')
  await run(ani, `select public.save_reflection('west-java', 1, 'Buang sampah di tempatnya.')`)
  await quiz(outsider, 202, '{1,2,0}')
}, 60_000)

afterAll(() => db.close())

describe('class_results', () => {
  it('summarises each student and mission, keeping the first quiz score', async () => {
    const rows = await results(guru)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      studentId: ani, regionId: 'west-java', level: 1, completed: true, attempts: 2,
      firstScore: 1, bestScore: 3, total: 3, quizTries: 2, reflection: 'Buang sampah di tempatnya.',
    })
    expect(rows[0].lastActivity).toBeTruthy()
  })

  it('is refused to everyone but the class teacher', async () => {
    for (const who of [otherGuru, ani]) await expect(results(who)).rejects.toThrow('Not allowed')
    await expect(results(null)).rejects.toThrow('permission denied')
  })

  it('stops counting a student who left the class', async () => {
    await run(ani, `select public.remove_class_member('${classId}', '${ani}')`)
    expect(await results(guru)).toEqual([])
  })
})

describe('report helpers', () => {
  const row = (studentId: string, firstScore: number | null, completed: boolean) =>
    ({ studentId, regionId: 'west-java', level: 1, completed, firstScore, total: 3 }) as MissionResult

  it('averages first scores over students who took the quiz', () => {
    const rows = [row('a', 3, true), row('b', 0, false), row('c', null, true), row('gone', 3, true)]
    expect(summarize(rows, ['a', 'b', 'c', 'd'], 'west-java', 1))
      .toEqual({ completed: 2, quizzed: 2, averagePercent: 50 })
    expect(summarize([], ['a'], 'west-java', 1).averagePercent).toBeNull()
  })

  it('writes a CSV that a spreadsheet cannot run', () => {
    const csv = toCsv([['=HYPERLINK("x")', '+1', '-1', '@a', 'a;b', 'dua\nbaris', null, 7]])
    expect(csv).toBe(
      '\uFEFF"\'=HYPERLINK(""x"")";\'+1;\'-1;\'@a;"a;b";"dua\nbaris";;7\r\n')
  })
})
