// @vitest-environment node
/** Lesson content, server scoring and who may read a student's answers. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LESSONS, scoreQuiz } from '@/data/lessons'
import { MISSIONS } from '@/data/regions'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

const ani = '00000000-0000-0000-0000-000000000001'
const budi = '00000000-0000-0000-0000-000000000002'
const guru = '00000000-0000-0000-0000-000000000003'

let db: PGlite

async function run<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; set test.uid = '${uid ?? ''}';`)
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

const submit = (uid: string | null, id: number, level: number, answers: string) =>
  run<{ result: { score: number; total: number } }>(
    uid,
    `select public.submit_quiz('10000000-0000-0000-0000-${String(id).padStart(12, '0')}',
       'west-java', ${level}, '${answers}') as result`
  ).then((rows) => rows[0].result)

const reflect = (uid: string | null, body: string) =>
  run(uid, `select public.save_reflection('west-java', 1, $1)`, [body])

async function emptyProject() {
  const db = new PGlite()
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
  return db
}

beforeAll(async () => {
  db = await emptyProject()
  await db.exec(read('supabase/schema.sql'))
  for (const [index, id] of [ani, budi, guru].entries()) {
    await db.exec(`insert into auth.users (id, email) values ('${id}', 'u${index}@example.com')`)
  }
  await db.exec(`
    insert into public.schools (id, name)
      values ('aaaaaaaa-0000-0000-0000-000000000000', 'SMP A');
    update public.profiles set role = 'teacher', school_id = 'aaaaaaaa-0000-0000-0000-000000000000'
      where id = '${guru}';
  `)
  const [{ id: classId }] = await run<{ id: string }>(guru, `select public.create_class('7A') as id`)
  const [{ code }] = await run<{ code: string }>(guru, `select code from public.class_codes where class_id = '${classId}'`)
  await run(ani, `select public.join_class('${code}')`)
}, 60_000)

afterAll(() => db.close())

describe('lessons', () => {
  it('exist for every mission, in both languages', () => {
    for (const mission of MISSIONS) {
      const lesson = LESSONS.find((l) => l.regionId === mission.regionId && l.level === mission.level)
      expect(lesson, mission.id).toBeDefined()
      const texts = [lesson!.objective, lesson!.reflection, ...lesson!.questions.flatMap(
        (q) => [q.prompt, q.explanation, ...q.options])]
      for (const text of texts) expect(text.id && text.en).toBeTruthy()
    }
  })

  it('have the same answer key in the app and the database', async () => {
    const { rows } = await db.query<{ level: number; answer_key: number[] }>(
      'select level, answer_key from public.lesson_catalog order by level')
    expect(rows.map((r) => [r.level, r.answer_key])).toEqual(
      LESSONS.map((l) => [l.level, l.questions.map((q) => q.answer)]))
    expect(scoreQuiz(LESSONS[0], rows[0].answer_key)).toBe(3)
  })
})

describe('quiz and reflection storage', () => {
  it('scores on the server and keeps the first result of a retried request', async () => {
    expect(await submit(ani, 1, 1, '{1,2,1}')).toEqual({ score: 2, total: 3 })
    expect(await submit(ani, 1, 1, '{1,2,0}')).toEqual({ score: 2, total: 3 })
    expect(await submit(ani, 2, 1, '{1,2,0}')).toEqual({ score: 3, total: 3 })
  })

  it.each(['{1,2}', '{1,2,3}', '{1,2,NULL}', '{}'])('rejects answers %s', async (answers) => {
    await expect(submit(ani, 3, 1, answers)).rejects.toThrow('Invalid quiz submission')
  })

  it('refuses guests and unknown missions', async () => {
    await expect(submit(null, 4, 1, '{1,2,0}')).rejects.toThrow('permission denied')
    await expect(submit(ani, 4, 9, '{1,2,0}')).rejects.toThrow('Invalid quiz submission')
    await expect(reflect(null, 'halo')).rejects.toThrow('permission denied')
  })

  it('keeps one trimmed reflection per mission', async () => {
    await reflect(ani, 'pertama')
    await reflect(ani, '  \n kedua \t ')
    expect(await run(ani, 'select body from public.reflections')).toEqual([{ body: 'kedua' }])
    await expect(reflect(ani, ' \n ')).rejects.toThrow('Invalid reflection')
    await expect(reflect(ani, 'x'.repeat(1001))).rejects.toThrow('Invalid reflection')
  })

  it('shows answers only to the student and their class teacher', async () => {
    for (const table of ['quiz_attempts', 'reflections']) {
      const count = async (uid: string) =>
        (await run(uid, `select 1 from public.${table}`)).length
      expect(await count(ani)).toBeGreaterThan(0)
      expect(await count(guru)).toBe(await count(ani))
      expect(await count(budi)).toBe(0)
    }
  })

  it('does not let clients write rows or read the answer key directly', async () => {
    await expect(run(ani, 'update public.quiz_attempts set score = 3')).rejects.toThrow('permission denied')
    await expect(run(ani, 'delete from public.reflections')).rejects.toThrow('permission denied')
    await expect(run(ani, 'select * from public.lesson_catalog')).rejects.toThrow('permission denied')
  })

  it('limits how often a quiz can be submitted', async () => {
    for (let id = 100; id < 130; id += 1) await submit(budi, id, 2, '{2,0,1}')
    await expect(submit(budi, 200, 2, '{2,0,1}')).rejects.toThrow('rate limit')
  })

  it('removes everything when the account is deleted', async () => {
    await run(ani, 'select public.delete_my_account()')
    const { rows } = await db.query(
      `select 1 from public.quiz_attempts where user_id = '${ani}'
       union all select 1 from public.reflections where user_id = '${ani}'`)
    expect(rows).toEqual([])
  })
})
